// Main application logic
class TranscriberApp {
  constructor() {
    this.ws = null;
    this.audioContext = null;
    this.mediaStream = null;
    this.audioWorkletNode = null;
    this.isRecording = false;
    this.fullTranscript = [];
    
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

    // Load saved API key from localStorage
    const savedApiKey = localStorage.getItem('sonioxApiKey');
    if (savedApiKey) {
      this.apiKeyInput.value = savedApiKey;
    }

    // Event listeners
    this.startBtn.addEventListener('click', () => this.startRecording());
    this.stopBtn.addEventListener('click', () => this.stopRecording());
    this.showTranscriptBtn.addEventListener('click', () => this.showTranscriptWindow());
    this.saveBtn.addEventListener('click', () => this.saveTranscript());
  }

  async showTranscriptWindow() {
    await window.electronAPI.openTranscriptWindow();
  }

  updateStatus(message, type = 'info') {
    this.statusDiv.textContent = message;
    this.statusDiv.className = 'status';
    if (type === 'recording') {
      this.statusDiv.classList.add('recording');
    } else if (type === 'error') {
      this.statusDiv.classList.add('error');
    }
  }

  async startRecording() {
    const apiKey = this.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.updateStatus('Please enter your Soniox API key', 'error');
      return;
    }

    // Save API key
    localStorage.setItem('sonioxApiKey', apiKey);

    const useMic = this.useMicCheckbox.checked;
    const useSystemAudio = this.useSystemAudioCheckbox.checked;

    if (!useMic && !useSystemAudio) {
      this.updateStatus('Please select at least one audio source', 'error');
      return;
    }

    try {
      this.updateStatus('Initializing audio...', 'info');
      
      // Initialize audio context
      this.audioContext = new AudioContext({ sampleRate: 16000 });
      
      // Get audio streams
      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
          channelCount: 1
        }
      };

      // For system audio on Linux, we need to select the monitor source
      if (useSystemAudio && useMic) {
        // Mix both sources - this is simplified, real implementation would merge streams
        this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      } else if (useSystemAudio) {
        // Try to get system audio (monitor source)
        // On Linux with PulseAudio, this would be something like "alsa_output.pci-0000_00_1f.3.analog-stereo.monitor"
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(device => device.kind === 'audioinput');
        
        // Look for monitor/loopback device
        const monitorDevice = audioInputs.find(device => 
          device.label.toLowerCase().includes('monitor') || 
          device.label.toLowerCase().includes('loopback') ||
          device.label.toLowerCase().includes('what u hear')
        );

        if (monitorDevice) {
          constraints.audio.deviceId = { exact: monitorDevice.deviceId };
          this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
          this.updateStatus('Using system audio monitor', 'info');
        } else {
          this.updateStatus('No system audio monitor found. Using microphone instead.', 'error');
          this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
        }
      } else {
        this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      }

      // Connect to Soniox
      await this.connectToSoniox(apiKey);
      
      // Start audio processing
      await this.startAudioProcessing();
      
      this.isRecording = true;
      this.startBtn.disabled = true;
      this.stopBtn.disabled = false;
      this.saveBtn.disabled = false;
      this.updateStatus('🔴 Recording...', 'recording');
      
      // Open transcript window automatically
      await this.showTranscriptWindow();
      
    } catch (error) {
      console.error('Error starting recording:', error);
      this.updateStatus(`Error: ${error.message}`, 'error');
      this.cleanup();
    }
  }

  async connectToSoniox(apiKey) {
    return new Promise((resolve, reject) => {
      this.updateStatus('Connecting to Soniox...', 'info');
      
      // Soniox WebSocket endpoint
      this.ws = new WebSocket('wss://api.soniox.com/transcribe-websocket');
      
      this.ws.onopen = () => {
        console.log('WebSocket connected');
        
        // Send configuration
        const config = {
          api_key: apiKey,
          model: 'sr_v2', // Serbian model
          enable_streaming: true,
          enable_speaker_diarization: this.enableDiarizationCheckbox.checked,
          num_speakers: this.enableDiarizationCheckbox.checked ? 4 : undefined,
          language: this.languageSelect.value
        };
        
        this.ws.send(JSON.stringify(config));
        resolve();
      };

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        reject(new Error('Failed to connect to Soniox'));
      };

      this.ws.onmessage = (event) => {
        this.handleTranscriptResponse(event.data);
      };

      this.ws.onclose = () => {
        console.log('WebSocket closed');
        if (this.isRecording) {
          this.updateStatus('Connection lost', 'error');
        }
      };

      // Timeout after 10 seconds
      setTimeout(() => {
        if (this.ws.readyState !== WebSocket.OPEN) {
          reject(new Error('Connection timeout'));
        }
      }, 10000);
    });
  }

  async startAudioProcessing() {
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    
    // Use ScriptProcessorNode for audio processing
    // Note: AudioWorklet would be better but requires more setup
    const bufferSize = 4096;
    this.processor = this.audioContext.createScriptProcessor(bufferSize, 1, 1);
    
    this.processor.onaudioprocess = (e) => {
      if (!this.isRecording || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }

      const inputData = e.inputBuffer.getChannelData(0);
      
      // Convert Float32Array to Int16Array (PCM 16-bit)
      const pcmData = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        const s = Math.max(-1, Math.min(1, inputData[i]));
        pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      
      // Send audio data to Soniox
      this.ws.send(pcmData.buffer);
    };
    
    source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
  }

  handleTranscriptResponse(data) {
    try {
      const response = JSON.parse(data);
      
      if (response.status === 'error') {
        console.error('Soniox error:', response.error);
        this.updateStatus(`Soniox error: ${response.error}`, 'error');
        return;
      }

      if (response.result && response.result.words && response.result.words.length > 0) {
        const result = response.result;
        const isFinal = response.is_final || false;
        
        // Extract speaker info if available
        const speaker = result.speaker_id !== undefined ? `Speaker ${result.speaker_id + 1}` : 'Speaker';
        
        // Get transcript text
        const text = result.words.map(w => w.text).join(' ');
        
        // Get timestamp
        const timestamp = new Date().toLocaleTimeString();
        
        const transcriptData = {
          speaker,
          text,
          timestamp,
          isFinal
        };
        
        if (isFinal) {
          this.fullTranscript.push(transcriptData);
        }
        
        // Send to transcript window
        window.electronAPI.sendTranscriptUpdate(transcriptData);
      }
    } catch (error) {
      console.error('Error parsing transcript:', error);
    }
  }

  stopRecording() {
    this.isRecording = false;
    this.updateStatus('Stopping recording...', 'info');
    
    // Send end of stream to Soniox
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ end_of_stream: true }));
    }
    
    setTimeout(() => {
      this.cleanup();
      this.updateStatus('Recording stopped', 'info');
      this.startBtn.disabled = false;
      this.stopBtn.disabled = true;
    }, 500);
  }

  cleanup() {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    this.isRecording = false;
  }

  async saveTranscript() {
    if (this.fullTranscript.length === 0) {
      this.updateStatus('No transcript to save', 'error');
      return;
    }

    // Format transcript
    let content = `Meeting Transcript\n`;
    content += `Generated: ${new Date().toLocaleString()}\n`;
    content += `Language: ${this.languageSelect.value}\n`;
    content += `Speaker Diarization: ${this.enableDiarizationCheckbox.checked ? 'Enabled' : 'Disabled'}\n`;
    content += `\n${'='.repeat(80)}\n\n`;
    
    this.fullTranscript.forEach(entry => {
      content += `[${entry.timestamp}] ${entry.speaker}:\n`;
      content += `${entry.text}\n\n`;
    });

    const result = await window.electronAPI.saveTranscript(content);
    
    if (result.success) {
      this.updateStatus(`Transcript saved to ${result.path}`, 'info');
    } else {
      this.updateStatus(`Failed to save: ${result.error}`, 'error');
    }
  }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new TranscriberApp();
});
