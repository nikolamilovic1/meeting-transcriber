# Quick Start Guide

## 5-Minute Setup

### Step 1: Install Dependencies (1 minute)

```bash
cd meeting-transcriber
./setup.sh
```

Or manually:
```bash
npm install
```

### Step 2: Get Soniox API Key (2 minutes)

1. Go to [https://soniox.com](https://soniox.com)
2. Sign up for a free account
3. Navigate to dashboard
4. Copy your API key

### Step 3: Configure System Audio (Linux only, 1 minute)

**Option A: Using pavucontrol (Easiest)**

```bash
# Install if needed
sudo apt install pavucontrol

# Open it
pavucontrol
```

Then:
1. Start recording in the app
2. Switch to pavucontrol's "Recording" tab
3. Find "Chromium" or "Electron"
4. Change source to "Monitor of [Your Output]"

**Option B: Load loopback module**

```bash
pactl load-module module-loopback latency_msec=1
```

### Step 4: Launch and Test (1 minute)

```bash
npm start
```

1. Paste your API key
2. Check both "Microphone" and "System Audio"
3. Enable "Speaker Diarization"
4. Click "Start Recording"
5. Say something!

## Testing Without a Real Meeting

### Test Microphone Only

1. Uncheck "System Audio"
2. Check only "Microphone"
3. Click Start
4. Speak clearly in Serbian or English
5. Watch the transcript window populate

### Test System Audio

1. Play a YouTube video with speech
2. Check "System Audio" in the app
3. Click Start
4. The video audio should be transcribed

## Common First-Time Issues

### "Failed to connect to Soniox"

- Check internet connection
- Verify API key is correct (no extra spaces)
- Try regenerating API key in Soniox dashboard

### "No system audio monitor found"

- You're in microphone-only mode (still works!)
- Follow Step 3 above to configure system audio
- Or just use microphone for now

### No transcript appearing

- Wait 3-5 seconds (first transcription can be slow)
- Check if you selected the right language
- Ensure you're speaking clearly
- Check browser console (Ctrl+Shift+I) for errors

## What to Expect

### First transcription
- May take 2-5 seconds
- Will improve as you continue speaking

### Accuracy
- **Serbian**: 85-95% for clear speech
- **English**: 90-98%
- Works better with:
  - Clear pronunciation
  - Minimal background noise
  - Good microphone

### Speaker Diarization
- Identifies 2-4 speakers automatically
- Labels them as "Speaker 1", "Speaker 2", etc.
- Requires at least 2 different voices

## Using in Real Meetings

### Microsoft Teams (Desktop)
1. Join your Teams meeting
2. Start the transcriber
3. Configure audio routing (see Step 3)
4. Both you and remote participants will be transcribed

### Zoom (Desktop)
Same as Teams - works with any desktop app

### Google Meet (Browser)
1. Open Meet in Chrome/Edge
2. Start the transcriber
3. Select system audio monitor
4. The browser tab audio will be captured

### Tips for Best Results

- **Use headphones** to avoid echo
- **Mute when not speaking** to reduce noise
- **Speak clearly** and avoid talking over others
- **Check audio levels** in pavucontrol
- **Close unnecessary apps** to save CPU

## Saving Your Work

1. Click "Stop" when meeting ends
2. Click "Save Transcript"
3. Choose location and filename
4. Opens in any text editor

## Next Steps

- Read the full README.md for detailed info
- Customize config.json for your preferences
- Check troubleshooting section for issues

---

**Ready to transcribe? Run `npm start` and get started! 🚀**
