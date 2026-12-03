# Meeting Transcriber - Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Meeting Transcriber                      │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              Electron Main Process                      │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │ │
│  │  │ Main Window  │  │  Transcript   │  │   IPC Bridge │ │ │
│  │  │  Management  │  │    Window     │  │   (preload)  │ │ │
│  │  └──────┬───────┘  └───────┬──────┘  └──────┬───────┘ │ │
│  └─────────┼──────────────────┼─────────────────┼─────────┘ │
│            │                  │                 │            │
│            ▼                  ▼                 ▼            │
│  ┌─────────────────────────────────────────────────────────┐│
│  │           Renderer Process (Browser Context)            ││
│  │                                                          ││
│  │  ┌────────────────────┐      ┌──────────────────────┐  ││
│  │  │  Control Panel UI  │      │  Transcript Window   │  ││
│  │  │  (index.html)      │      │  (transcript.html)   │  ││
│  │  │                    │      │                      │  ││
│  │  │ • API Key Input    │◄────►│ • Live Updates       │  ││
│  │  │ • Language Select  │ IPC  │ • Speaker Labels     │  ││
│  │  │ • Audio Sources    │      │ • Timestamps         │  ││
│  │  │ • Start/Stop       │      │ • Copy/Clear         │  ││
│  │  └──────┬─────────────┘      └──────────────────────┘  ││
│  │         │                                                ││
│  │         ▼                                                ││
│  │  ┌────────────────────────────────────────────────────┐ ││
│  │  │         Application Logic (app.js)                 │ ││
│  │  │                                                     │ ││
│  │  │  ┌─────────────────────────────────────────────┐  │ ││
│  │  │  │          Audio Capture Module              │  │ ││
│  │  │  │                                             │  │ ││
│  │  │  │  • getUserMedia()                          │  │ ││
│  │  │  │  • AudioContext (16kHz)                    │  │ ││
│  │  │  │  • ScriptProcessorNode                     │  │ ││
│  │  │  │  • Float32 → Int16 PCM conversion          │  │ ││
│  │  │  └──────────────┬──────────────────────────────┘  │ ││
│  │  │                 │                                  │ ││
│  │  │                 ▼                                  │ ││
│  │  │  ┌─────────────────────────────────────────────┐  │ ││
│  │  │  │       WebSocket Client                      │  │ ││
│  │  │  │                                             │  │ ││
│  │  │  │  • Connection management                   │  │ ││
│  │  │  │  • Binary audio streaming                  │  │ ││
│  │  │  │  • JSON config/response handling           │  │ ││
│  │  │  └──────────────┬──────────────────────────────┘  │ ││
│  │  └─────────────────┼──────────────────────────────────┘ ││
│  └────────────────────┼────────────────────────────────────┘│
└────────────────────────┼─────────────────────────────────────┘
                         │
                         │ WSS (Binary Audio + JSON)
                         │
                         ▼
              ┌──────────────────────┐
              │                      │
              │   Soniox Cloud API   │
              │                      │
              │  • Speech Recognition│
              │  • Speaker Diarization│
              │  • Serbian Model     │
              │                      │
              └──────────┬───────────┘
                         │
                         │ JSON Response
                         │ (Transcripts)
                         │
                         ▼
              ┌──────────────────────┐
              │   Local Storage      │
              │                      │
              │  • Full Transcript   │
              │  • API Key Cache     │
              │                      │
              └──────────────────────┘
```

## Audio Flow Diagram

```
┌─────────────┐
│ Microphone  │────┐
└─────────────┘    │
                   │
┌─────────────┐    │    ┌──────────────────┐
│System Audio │────┼───►│  getUserMedia()  │
│  (Monitor)  │    │    └────────┬─────────┘
└─────────────┘    │             │
                   │             ▼
                                ┌──────────────────┐
                                │  AudioContext    │
                                │  (16kHz, Mono)   │
                                └────────┬─────────┘
                                         │
                                         ▼
                                ┌──────────────────┐
                                │ MediaStreamSource│
                                └────────┬─────────┘
                                         │
                                         ▼
                                ┌──────────────────┐
                                │ScriptProcessor   │
                                │  (4096 samples)  │
                                └────────┬─────────┘
                                         │
                                         ▼
                                ┌──────────────────┐
                                │  PCM Conversion  │
                                │ Float32 → Int16  │
                                └────────┬─────────┘
                                         │
                                         ▼
                                ┌──────────────────┐
                                │  WebSocket Send  │
                                │  (Binary Data)   │
                                └────────┬─────────┘
                                         │
                                         ▼
                                    (to Soniox)
```

## Transcript Flow Diagram

```
┌──────────────────┐
│   Soniox API     │
└────────┬─────────┘
         │
         │ WebSocket Message
         │ (JSON)
         ▼
┌──────────────────────────────┐
│  WebSocket.onmessage()       │
│                              │
│  {                           │
│    result: {                 │
│      words: [...],           │
│      speaker_id: 0           │
│    },                        │
│    is_final: true            │
│  }                           │
└────────┬─────────────────────┘
         │
         ▼
┌──────────────────────────────┐
│  Parse & Extract             │
│                              │
│  • Text from words           │
│  • Speaker ID                │
│  • Timestamp                 │
│  • Final/Partial flag        │
└────────┬─────────────────────┘
         │
         ├─► Store in fullTranscript[] (if final)
         │
         ▼
┌──────────────────────────────┐
│  Send via IPC                │
│  electronAPI.sendTranscript  │
└────────┬─────────────────────┘
         │
         ▼
┌──────────────────────────────┐
│  Transcript Window           │
│  (transcript.js)             │
│                              │
│  • Create/Update UI entry    │
│  • Apply styling             │
│  • Auto-scroll               │
└──────────────────────────────┘
```

## Data Flow Summary

### Recording Phase
```
1. User clicks "Start Recording"
   ↓
2. Request audio permissions
   ↓
3. Initialize AudioContext (16kHz)
   ↓
4. Connect to Soniox WebSocket
   ↓
5. Send configuration JSON
   ↓
6. Start audio processing loop
   ↓
7. Capture → Convert → Send (continuous)
```

### Transcription Phase
```
1. Soniox receives audio chunks
   ↓
2. Processes with Serbian model
   ↓
3. Sends partial results (every ~500ms)
   ↓
4. App displays in transcript window
   ↓
5. Sends final results (when sentence complete)
   ↓
6. App stores + updates display
   ↓
7. Speaker diarization applied
```

### Export Phase
```
1. User clicks "Save Transcript"
   ↓
2. Format fullTranscript[] array
   ↓
3. Add metadata (time, language, etc.)
   ↓
4. Open save dialog (Electron)
   ↓
5. Write to file system
   ↓
6. Confirm to user
```

## Component Dependencies

```
main.js
  ├─ electron
  ├─ path
  └─ fs

preload.js
  └─ electron (contextBridge, ipcRenderer)

app.js
  ├─ Web Audio API
  ├─ WebSocket API
  ├─ localStorage
  └─ navigator.mediaDevices

transcript.js
  └─ DOM API

No external npm dependencies for core functionality!
(Only Electron itself)
```

## Security Boundaries

```
┌───────────────────────────────────────┐
│           Main Process                │
│         (Full Node.js access)         │
│                                       │
│  • File system access                 │
│  • OS integration                     │
│  • Window management                  │
└──────────────┬────────────────────────┘
               │
               │ IPC (Secure bridge)
               │
┌──────────────▼────────────────────────┐
│        Renderer Process               │
│      (Sandboxed browser context)      │
│                                       │
│  • No direct Node.js access           │
│  • Only Web APIs                      │
│  • IPC via preload script             │
│                                       │
│  ┌─────────────────────────────────┐  │
│  │   contextBridge                 │  │
│  │   (Exposed APIs only)           │  │
│  │                                 │  │
│  │  • openTranscriptWindow()       │  │
│  │  • sendTranscriptUpdate()       │  │
│  │  • saveTranscript()             │  │
│  └─────────────────────────────────┘  │
└───────────────────────────────────────┘
```

## File Structure Visual

```
meeting-transcriber/
│
├── 📦 package.json ─────────┐
│                            │
├── ⚙️ config.json           │ Configuration
│                            │
├── 🔐 .env.example          │
│                            │
├── 🛠️ setup.sh ──────────────┘
│
├── 📁 src/
│   │
│   ├── 📁 main/ ─────────────┐
│   │   ├── 🟦 main.js        │ Electron
│   │   └── 🟦 preload.js     │ Main Process
│   │                         │
│   └── 📁 renderer/ ─────────┤
│       ├── 📄 index.html     │
│       ├── 🟨 app.js         │ Renderer
│       ├── 📄 transcript.html│ Process
│       └── 🟨 transcript.js  │
│                             │
├── 📚 README.md ─────────────┤
├── 📚 QUICKSTART.md          │ Documentation
└── 📚 PROJECT_SUMMARY.md ────┘
```

## Network Communication

```
Electron App                    Soniox API
    │                               │
    │  WebSocket Handshake          │
    ├──────────────────────────────►│
    │  wss://api.soniox.com/...     │
    │                               │
    │  Connection Established       │
    │◄──────────────────────────────┤
    │                               │
    │  Config JSON                  │
    ├──────────────────────────────►│
    │  {api_key, model, ...}        │
    │                               │
    │  Audio Chunk 1 (Binary)       │
    ├──────────────────────────────►│
    │  [Int16Array]                 │
    │                               │
    │  Audio Chunk 2                │
    ├──────────────────────────────►│
    │                               │
    │  Partial Transcript           │
    │◄──────────────────────────────┤
    │  {result: {...}, is_final: false}
    │                               │
    │  Audio Chunk 3                │
    ├──────────────────────────────►│
    │                               │
    │  Final Transcript             │
    │◄──────────────────────────────┤
    │  {result: {...}, is_final: true}
    │                               │
    │  End of Stream                │
    ├──────────────────────────────►│
    │  {end_of_stream: true}        │
    │                               │
    │  WebSocket Close              │
    │◄──────────────────────────────┤
    │                               │
```

## State Management

```
Application States:
┌─────────┐
│ INITIAL │ (App just started)
└────┬────┘
     │ User clicks "Start"
     ▼
┌─────────────┐
│ CONNECTING  │ (Initializing audio + WebSocket)
└─────┬───────┘
      │ Success
      ▼
┌─────────────┐
│ RECORDING   │◄──┐ (Streaming audio + receiving transcripts)
└─────┬───────┘   │
      │           │ Still recording
      │ User      │
      │ clicks    │
      │ "Stop"    │
      ▼           │
┌─────────────┐   │
│ STOPPING    │───┘ (Sending end_of_stream)
└─────┬───────┘
      │
      ▼
┌─────────────┐
│ STOPPED     │ (Cleanup complete, ready to start again)
└─────────────┘
```

## Error Handling Flow

```
                ┌──────────────┐
                │  Try Action  │
                └──────┬───────┘
                       │
         ┌─────────────┴─────────────┐
         │                           │
    ┌────▼────┐                 ┌────▼────┐
    │ Success │                 │  Error  │
    └────┬────┘                 └────┬────┘
         │                           │
         ▼                           ▼
    ┌─────────┐             ┌──────────────┐
    │Continue │             │ Log to       │
    │Operation│             │ Console      │
    └─────────┘             └──────┬───────┘
                                   │
                                   ▼
                            ┌──────────────┐
                            │ Update UI    │
                            │ Status (red) │
                            └──────┬───────┘
                                   │
                                   ▼
                            ┌──────────────┐
                            │ Cleanup      │
                            │ Resources    │
                            └──────┬───────┘
                                   │
                                   ▼
                            ┌──────────────┐
                            │ Reset to     │
                            │ Initial State│
                            └──────────────┘
```

---

This architecture is designed for:
- ✅ **Simplicity** - Minimal components
- ✅ **Security** - Proper sandboxing
- ✅ **Performance** - Efficient audio processing
- ✅ **Maintainability** - Clear separation of concerns
- ✅ **Extensibility** - Easy to add features
