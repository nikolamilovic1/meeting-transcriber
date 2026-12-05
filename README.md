# Meeting Transcriber

A desktop app (Electron) for live meeting transcription with speaker labels, in Serbian, Croatian, Bosnian or English. It records the microphone, the computer's audio, or both, streams the audio to Soniox real-time speech recognition, and shows the transcript in a separate always-on-top window.

<img src="docs/screenshot.png" alt="Main window: API key, language, audio sources and recording controls" width="320">

## How it works

```mermaid
flowchart LR
    MIC["Microphone"] --> MIX["Web Audio<br/>mix, 16 kHz mono,<br/>16-bit PCM"]
    SYS["System audio<br/>(Monitor of …)"] --> MIX
    MIX -->|WebSocket| S["Soniox<br/>real-time STT"]
    S -->|tokens| TM["Transcript model<br/>final: speaker turns<br/>non-final: interim"]
    TM -->|Electron IPC| W["Transcript window<br/>copy or save"]
```

1. The main window captures audio with the Web Audio API at 16 kHz mono. When both sources are selected, it mixes them, and it converts the signal to 16-bit PCM.
2. The PCM chunks go over a WebSocket to the [Soniox real-time API](https://docs.soniox.com/api-reference/stt/websocket-api), with the language from the dropdown as a hint and optional speaker diarization.
3. Soniox answers with tokens. Final tokens are appended to the current speaker's turn. Non-final ones are shown as interim text until they settle ([`transcript-model.js`](src/renderer/transcript-model.js)).
4. The transcript window gets the updates over Electron IPC. You can copy the transcript or save it as a text file.

On the security side, context isolation is on and the renderers run without Node.js. A small preload API connects the windows, a Content Security Policy allows network connections only to Soniox, and the app grants only the audio and clipboard permissions.

## Run it

You need Node.js 20 or newer and a [Soniox](https://soniox.com) API key (a paid service, billed by usage).

```bash
npm install
npm start
```

Paste the API key into the main window, pick the language and audio sources, and press Start Recording. The key is kept in the app's local storage on your computer.

### Capturing system audio on Linux

PulseAudio and PipeWire provide a "Monitor of …" input for each output device, carrying whatever the computer plays. The app uses the first input whose name contains "monitor". List them with:

```bash
pactl list short sources | grep monitor
```

## Tests

```bash
npm test
```

The tests check how the token stream becomes speaker turns. They use Node's built-in test runner.

## Privacy

The audio is sent to Soniox for recognition. Let everyone in the meeting know before you record.

## License

[MIT](LICENSE)
