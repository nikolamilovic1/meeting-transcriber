// Main window: captures audio, streams it to Soniox and forwards the transcript.
// Soniox real-time API: https://docs.soniox.com/api-reference/stt/websocket-api
const SONIOX_URL = 'wss://stt-rt.soniox.com/transcribe-websocket';
const SONIOX_MODEL = 'stt-rt-v6';
const SAMPLE_RATE = 16000;
const BUFFER_SIZE = 4096;

class TranscriberApp {
  constructor() {
    this.ws = null;
    this.audioContext = null;
    this.streams = [];
    this.processor = null;
    this.isRecording = false;
    this.model = new TranscriptModel();
    this.initUI();
  }

  initUI() {
    this.apiKeyInput = document.getElementById('apiKey');
    this.languageSelect = document.getElementById('language');
    this.useMicCheckbox = document.getElementById('useMicrophone');
    this.useSystemAudioCheckbox = document.getElementById('useSystemAudio');
    this.enableDiarizationCheckbox = document.getElementById('enableDiarization');
    this.statusDiv = document.getElementById('status');
    this.startBtn = document.getElementById('startBtn');
    this.stopBtn = document.getElementById('stopBtn');
    this.showTranscriptBtn = document.getElementById('showTranscriptBtn');
    this.saveBtn = document.getElementById('saveBtn');

    // The key stays on this computer, in the app's local storage
    const savedApiKey = localStorage.getItem('sonioxApiKey');
    if (savedApiKey) this.apiKeyInput.value = savedApiKey;

    this.startBtn.addEventListener('click', () => this.startRecording());
    this.stopBtn.addEventListener('click', () => this.stopRecording());
    this.showTranscriptBtn.addEventListener('click', () => window.electronAPI.openTranscriptWindow());
    this.saveBtn.addEventListener('click', () => this.saveTranscript());
  }

  updateStatus(message, type = 'info') {
    this.statusDiv.textContent = message;
    this.statusDiv.className = 'status';
    if (type === 'recording' || type === 'error') this.statusDiv.classList.add(type);
  }

  async startRecording() {
    const apiKey = this.apiKeyInput.value.trim();
    if (!apiKey) {
      this.updateStatus('Please enter your Soniox API key', 'error');
      return;
    }
    const useMic = this.useMicCheckbox.checked;
    const useSystemAudio = this.useSystemAudioCheckbox.checked;
    if (!useMic && !useSystemAudio) {
      this.updateStatus('Please select at least one audio source', 'error');
      return;
    }
    localStorage.setItem('sonioxApiKey', apiKey);

    try {
      this.updateStatus('Starting audio...');
      this.audioContext = new AudioContext({ sampleRate: SAMPLE_RATE });
      this.streams = await this.openAudioStreams(useMic, useSystemAudio);
      await this.connectToSoniox(apiKey);
      this.startAudioProcessing();

      this.isRecording = true;
      this.startBtn.disabled = true;
      this.stopBtn.disabled = false;
      this.saveBtn.disabled = false;
      this.updateStatus('Recording...', 'recording');
      await window.electronAPI.openTranscriptWindow();
    } catch (error) {
      console.error('Error starting recording:', error);
      this.updateStatus(`Error: ${error.message}`, 'error');
      this.cleanup();
    }
  }

  async openAudioStreams(useMic, useSystemAudio) {
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
    const streams = [];
    if (useMic) {
      streams.push(await navigator.mediaDevices.getUserMedia({ audio }));
    }
    if (useSystemAudio) {
      // On Linux, PulseAudio/PipeWire expose what you hear as a "Monitor of ..." input device
      const monitor = await this.findMonitorDevice();
      if (monitor) {
        streams.push(await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: monitor.deviceId }, echoCancellation: false, noiseSuppression: false, channelCount: 1 },
        }));
      } else if (!useMic) {
        throw new Error('No system audio monitor device found (see README: capturing system audio)');
      } else {
        console.warn('No monitor device found; recording the microphone only');
      }
    }
    return streams;
  }

  async findMonitorDevice() {
    let devices = await navigator.mediaDevices.enumerateDevices();
    if (devices.every((d) => !d.label)) {
      // Device labels are hidden until audio permission has been granted once
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((t) => t.stop());
      devices = await navigator.mediaDevices.enumerateDevices();
    }
    return devices.find((d) => d.kind === 'audioinput' && /monitor|loopback/i.test(d.label));
  }

  connectToSoniox(apiKey) {
    return new Promise((resolve, reject) => {
      this.updateStatus('Connecting to Soniox...');
      // Browsers can't set headers on a WebSocket, so the key goes in the protocols list
      this.ws = new WebSocket(SONIOX_URL, ['soniox-api-key', apiKey]);
      const timeout = setTimeout(() => reject(new Error('Connection timeout')), 10000);

      this.ws.onopen = () => {
        clearTimeout(timeout);
        this.ws.send(JSON.stringify({
          model: SONIOX_MODEL,
          audio_format: 'pcm_s16le',
          sample_rate: SAMPLE_RATE,
          num_channels: 1,
          language_hints: [this.languageSelect.value],
          enable_speaker_diarization: this.enableDiarizationCheckbox.checked,
        }));
        resolve();
      };
      this.ws.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Could not connect to Soniox'));
      };
      this.ws.onmessage = (event) => this.handleResponse(event.data);
      this.ws.onclose = () => {
        if (this.isRecording) {
          this.updateStatus('Connection closed', 'error');
          this.cleanup();
        }
      };
    });
  }

  startAudioProcessing() {
    // Every selected source feeds the same node, which mixes them
    this.processor = this.audioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);
    for (const stream of this.streams) {
      this.audioContext.createMediaStreamSource(stream).connect(this.processor);
    }
    this.processor.onaudioprocess = (e) => {
      if (!this.isRecording || this.ws?.readyState !== WebSocket.OPEN) return;
      const input = e.inputBuffer.getChannelData(0);
      const pcm = new Int16Array(input.length); // float [-1, 1] -> 16-bit PCM
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.ws.send(pcm.buffer);
    };
    // The node only runs while connected to the output; it writes silence there
    this.processor.connect(this.audioContext.destination);
  }

  handleResponse(data) {
    let response;
    try {
      response = JSON.parse(data);
    } catch (error) {
      console.error('Could not parse Soniox response:', error);
      return;
    }
    if (response.error_code) {
      // Authentication and configuration errors arrive here, after the connection opened
      this.updateStatus(`Soniox error ${response.error_code}: ${response.error_message || response.error_type || ''}`, 'error');
      this.cleanup();
      return;
    }
    if (response.tokens?.length) {
      window.electronAPI.sendTranscriptUpdate(this.model.apply(response.tokens));
    }
    if (response.finished) {
      this.cleanup();
      this.updateStatus('Recording stopped');
    }
  }

  stopRecording() {
    this.isRecording = false;
    this.stopBtn.disabled = true;
    this.updateStatus('Finishing the transcript...');
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(''); // an empty text frame ends the stream; Soniox sends the last tokens, then "finished"
      setTimeout(() => this.cleanup(), 5000); // in case "finished" never comes
    } else {
      this.cleanup();
    }
  }

  cleanup() {
    this.processor?.disconnect();
    this.processor = null;
    this.streams.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    this.streams = [];
    this.audioContext?.close();
    this.audioContext = null;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.isRecording = false;
    this.startBtn.disabled = false;
    this.stopBtn.disabled = true;
  }

  async saveTranscript() {
    if (this.model.segments.length === 0) {
      this.updateStatus('No transcript to save yet', 'error');
      return;
    }
    const content = this.model.toText({
      language: this.languageSelect.value,
      diarization: this.enableDiarizationCheckbox.checked,
    });
    const result = await window.electronAPI.saveTranscript(content);
    if (result.success) {
      this.updateStatus(`Transcript saved to ${result.path}`);
    } else if (result.error !== 'Cancelled') {
      this.updateStatus(`Failed to save: ${result.error}`, 'error');
    }
  }
}

document.addEventListener('DOMContentLoaded', () => new TranscriberApp());
