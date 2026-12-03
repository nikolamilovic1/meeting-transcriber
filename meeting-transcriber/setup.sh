#!/bin/bash

# Meeting Transcriber - Linux Setup Script
# This script helps configure your system for audio capture

set -e

echo "=================================="
echo "Meeting Transcriber Setup"
echo "=================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if PulseAudio or PipeWire is running
echo "Checking audio system..."
if systemctl --user is-active --quiet pulseaudio || pgrep -x pulseaudio > /dev/null; then
    echo -e "${GREEN}✓ PulseAudio is running${NC}"
    AUDIO_SYSTEM="pulseaudio"
elif systemctl --user is-active --quiet pipewire-pulse || pgrep -x pipewire > /dev/null; then
    echo -e "${GREEN}✓ PipeWire is running${NC}"
    AUDIO_SYSTEM="pipewire"
else
    echo -e "${RED}✗ Neither PulseAudio nor PipeWire detected${NC}"
    echo "Please install PulseAudio or PipeWire first."
    exit 1
fi

# Check for pavucontrol
echo ""
echo "Checking for pavucontrol..."
if command -v pavucontrol &> /dev/null; then
    echo -e "${GREEN}✓ pavucontrol is installed${NC}"
else
    echo -e "${YELLOW}⚠ pavucontrol not found${NC}"
    echo "Would you like to install it? (y/n)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        if command -v apt &> /dev/null; then
            sudo apt update && sudo apt install -y pavucontrol
        elif command -v dnf &> /dev/null; then
            sudo dnf install -y pavucontrol
        elif command -v pacman &> /dev/null; then
            sudo pacman -S pavucontrol
        else
            echo -e "${RED}Could not determine package manager. Please install pavucontrol manually.${NC}"
        fi
    fi
fi

# Check user groups
echo ""
echo "Checking user permissions..."
if groups | grep -q audio; then
    echo -e "${GREEN}✓ User is in 'audio' group${NC}"
else
    echo -e "${YELLOW}⚠ User is not in 'audio' group${NC}"
    echo "Adding user to 'audio' group..."
    sudo usermod -a -G audio "$USER"
    echo -e "${GREEN}✓ Added to 'audio' group (you may need to log out and back in)${NC}"
fi

# List available audio sources
echo ""
echo "Available audio sources:"
echo "------------------------"
if [ "$AUDIO_SYSTEM" = "pulseaudio" ]; then
    pactl list sources | grep -E "Name:|Description:" | sed 's/^/  /'
else
    pw-cli list-objects | grep -A 3 "type.*Source" | grep -E "node.name|node.description" | sed 's/^/  /'
fi

# Check for monitor sources
echo ""
echo "Looking for system audio monitor sources..."
if [ "$AUDIO_SYSTEM" = "pulseaudio" ]; then
    MONITORS=$(pactl list sources | grep -c "\.monitor")
else
    MONITORS=$(pw-cli list-objects | grep -c "monitor")
fi

if [ "$MONITORS" -gt 0 ]; then
    echo -e "${GREEN}✓ Found $MONITORS monitor source(s)${NC}"
    echo "You can capture system audio!"
else
    echo -e "${YELLOW}⚠ No monitor sources found${NC}"
    echo ""
    echo "To create a loopback for system audio capture:"
    echo "  pactl load-module module-loopback latency_msec=1"
    echo ""
    echo "To make it permanent, add this to ~/.config/pulse/default.pa:"
    echo "  load-module module-loopback latency_msec=1"
fi

# Check Node.js and npm
echo ""
echo "Checking Node.js installation..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo -e "${GREEN}✓ Node.js is installed ($NODE_VERSION)${NC}"
    
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        echo -e "${GREEN}✓ npm is installed ($NPM_VERSION)${NC}"
    else
        echo -e "${RED}✗ npm not found${NC}"
        echo "Please install npm."
        exit 1
    fi
else
    echo -e "${RED}✗ Node.js not found${NC}"
    echo "Please install Node.js (v16 or higher)."
    echo "Visit: https://nodejs.org/"
    exit 1
fi

# Install npm dependencies
echo ""
echo "Installing npm dependencies..."
npm install

echo ""
echo "=================================="
echo -e "${GREEN}Setup Complete!${NC}"
echo "=================================="
echo ""
echo "Next steps:"
echo "1. Get your Soniox API key from https://soniox.com"
echo "2. Run 'npm start' to launch the app"
echo "3. If you need to capture system audio:"
echo "   - Start recording in the app"
echo "   - Open pavucontrol"
echo "   - Go to Recording tab"
echo "   - Change the source to 'Monitor of [your audio output]'"
echo ""
echo "For troubleshooting, see README.md"
echo ""
