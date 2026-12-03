# 🎙️ Meeting Transcriber

A lightweight, real-time meeting transcription app with Serbian language support, built with Electron and Soniox.

## ✨ Features

- ✅ **Real-time transcription** - Live speech-to-text during meetings
- ✅ **Serbian language support** - Optimized for Serbian (also supports English, Croatian, Bosnian)
- ✅ **Speaker diarization** - Identifies different speakers automatically
- ✅ **System audio capture** - Record both microphone and system audio (Linux with PulseAudio/PipeWire)
- ✅ **Floating transcript window** - Always-on-top live transcript display
- ✅ **Export functionality** - Save transcripts as .txt or .md files
- ✅ **Privacy-focused** - All processing happens locally, audio sent only to Soniox API
- ✅ **Lightweight** - Minimal resource usage

## 📋 Prerequisites

1. **Node.js** (v16 or higher)
2. **npm** (comes with Node.js)
3. **Soniox API Key** - Get one at [https://soniox.com](https://soniox.com)
4. **Linux Audio Setup** (for system audio):
   - PulseAudio or PipeWire
   - pavucontrol (for audio routing)

## 🚀 Installation

### 1. Clone or download this repository

```bash
cd meeting-transcriber
```

### 2. Install dependencies

```bash
npm install
```

### 3. Get your Soniox API key

1. Sign up at [Soniox](https://soniox.com)
2. Navigate to your dashboard
3. Copy your API key

## 🎯 Usage

### Starting the app

```bash
npm start
```

For development mode with DevTools:

```bash
npm run dev
```

### Basic workflow

1. **Enter your Soniox API key** in the main window
2. **Select language** (default: Serbian)
3. **Choose audio sources**:
   - ✅ Microphone (your voice)
   - ✅ System Audio (meeting audio from Teams/Zoom/Meet)
4. **Enable speaker diarization** (optional, but recommended)
5. Click **Start Recording**
6. The transcript window will open automatically
7. Start your meeting and speak!
8. Click **Stop** when done
9. Click **Save Transcript** to export

## 🔊 Linux System Audio Setup

To capture system audio (e.g., from Teams, Zoom, Google Meet), you need to configure a monitor source:

### Method 1: Using pavucontrol (Recommended)

1. Install pavucontrol:
```bash
sudo apt install pavucontrol  # Ubuntu/Debian
sudo dnf install pavucontrol  # Fedora
```

2. Open pavucontrol:
```bash
pavucontrol
```

3. Go to the **Recording** tab
4. Start recording in the app
5. In pavucontrol, you'll see "Chromium" or "Electron" 
6. Change its source to **Monitor of [Your Audio Output]**

### Method 2: PulseAudio Loopback Module

```bash
# Create a loopback from your output to a virtual input
pactl load-module module-loopback latency_msec=1
```

To make it permanent, add this to `~/.config/pulse/default.pa`:
```
load-module module-loopback latency_msec=1
```

### Method 3: Using PipeWire (Modern Linux)

If you're using PipeWire (default on Ubuntu 22.04+, Fedora 34+):

```bash
# Check if PipeWire is running
systemctl --user status pipewire pipewire-pulse
```

PipeWire usually creates monitor sources automatically. Just select the monitor device in the app.

## 🔧 Configuration Options

### Language Support

Supported languages:
- **sr** - Serbian (Српски)
- **en** - English
- **hr** - Croatian
- **bs** - Bosnian

### Speaker Diarization

When enabled:
- Identifies up to 4 different speakers
- Labels them as "Speaker 1", "Speaker 2", etc.
- Useful for multi-person meetings

### Audio Sources

- **Microphone only**: Records only your voice
- **System audio only**: Records only meeting participants
- **Both**: Records everyone (you + remote participants)

## 📁 Project Structure

```
meeting-transcriber/
├── src/
│   ├── main/
│   │   ├── main.js          # Electron main process
│   │   └── preload.js       # IPC bridge
│   └── renderer/
│       ├── index.html       # Main control panel
│       ├── app.js           # Main app logic
│       ├── transcript.html  # Transcript display
│       └── transcript.js    # Transcript logic
├── package.json
└── README.md
```

## 🐛 Troubleshooting

### "No system audio monitor found"

**Problem**: App can't find system audio source.

**Solutions**:
1. Make sure PulseAudio/PipeWire is running
2. Install pavucontrol and manually route audio (see Linux Setup above)
3. Try running: `pactl list sources | grep -i monitor`
4. Look for sources with "monitor" in the name

### "Failed to connect to Soniox"

**Problem**: Can't connect to Soniox API.

**Solutions**:
1. Check your API key is correct
2. Verify internet connection
3. Check Soniox service status
4. Look at browser console (Ctrl+Shift+I) for detailed errors

### "Permission denied" for microphone

**Problem**: Browser/Electron can't access microphone.

**Solutions**:
1. Grant microphone permissions when prompted
2. Check system settings > Privacy > Microphone
3. On Linux, ensure your user is in the `audio` group:
   ```bash
   sudo usermod -a -G audio $USER
   ```

### Audio quality is poor

**Problem**: Choppy or low-quality transcription.

**Solutions**:
1. Reduce buffer size in app.js (try 2048 instead of 4096)
2. Close other audio applications
3. Check CPU usage - transcription is CPU-intensive
4. Ensure stable internet connection (for Soniox API)

### Transcript is not appearing

**Problem**: Recording starts but no text shows up.

**Solutions**:
1. Check browser console for errors
2. Verify Soniox API key is valid
3. Ensure you selected the correct language
4. Speak clearly and wait a few seconds (first transcription can be delayed)
5. Check WebSocket connection in DevTools (Network tab)

## 🔒 Privacy & Security

- **API Key**: Stored in browser's localStorage (encrypted by OS)
- **Audio data**: Streamed directly to Soniox, not stored locally
- **Transcripts**: Saved locally only when you click "Save"
- **No tracking**: No analytics or telemetry

## 📝 Soniox API Details

This app uses the Soniox Streaming API:
- **Endpoint**: `wss://api.soniox.com/transcribe-websocket`
- **Protocol**: WebSocket with binary audio (PCM 16-bit, 16kHz)
- **Model**: Serbian v2 (`sr_v2`)
- **Features used**: Streaming transcription, speaker diarization

For more details, see [Soniox Documentation](https://soniox.com/docs)

## 🚀 Future Enhancements

- [ ] Windows/macOS system audio support
- [ ] Browser extension for web-based meetings
- [ ] LLM-powered meeting summaries
- [ ] Multi-language auto-detection
- [ ] Custom vocabulary/terminology
- [ ] Cloud sync for transcripts
- [ ] Meeting analytics & insights

## 📄 License

MIT License - feel free to use and modify!

## 🙏 Acknowledgments

- **Soniox** - Excellent speech recognition API
- **Electron** - Cross-platform desktop framework

## 🤝 Contributing

Contributions welcome! Feel free to:
- Report bugs
- Suggest features
- Submit pull requests

## 📧 Support

For issues or questions:
1. Check the troubleshooting section above
2. Open an issue on GitHub
3. Contact Soniox support for API-related issues

---

**Happy transcribing! 🎉**
