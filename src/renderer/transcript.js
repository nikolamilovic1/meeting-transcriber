// Transcript window logic
class TranscriptWindow {
  constructor() {
    this.transcriptContainer = document.getElementById('transcriptContainer');
    this.clearBtn = document.getElementById('clearBtn');
    this.copyBtn = document.getElementById('copyBtn');
    this.entries = [];
    this.lastPartialIndex = -1;
    
    this.initListeners();
  }

  initListeners() {
    window.electronAPI.onTranscriptUpdate((data) => {
      this.addTranscript(data);
    });

    window.electronAPI.onClearTranscript(() => {
      this.clear();
    });

    this.clearBtn.addEventListener('click', () => {
      this.clear();
    });

    this.copyBtn.addEventListener('click', () => {
      this.copyToClipboard();
    });
  }

  addTranscript(data) {
    // Remove empty state if it exists
    const emptyState = this.transcriptContainer.querySelector('.empty-state');
    if (emptyState) {
      emptyState.remove();
    }

    const { speaker, text, timestamp, isFinal } = data;

    if (!isFinal) {
      // Update or create partial transcript
      if (this.lastPartialIndex >= 0) {
        const lastEntry = this.transcriptContainer.children[this.lastPartialIndex];
        if (lastEntry && lastEntry.classList.contains('partial')) {
          // Update existing partial
          const textDiv = lastEntry.querySelector('.text');
          if (textDiv) {
            textDiv.textContent = text;
          }
          return;
        }
      }

      // Create new partial entry
      const entry = this.createTranscriptEntry(speaker, text, timestamp, false);
      this.transcriptContainer.appendChild(entry);
      this.lastPartialIndex = this.transcriptContainer.children.length - 1;
    } else {
      // Final transcript
      if (this.lastPartialIndex >= 0) {
        // Remove partial if it exists
        const lastEntry = this.transcriptContainer.children[this.lastPartialIndex];
        if (lastEntry && lastEntry.classList.contains('partial')) {
          lastEntry.remove();
        }
        this.lastPartialIndex = -1;
      }

      // Add final entry
      const entry = this.createTranscriptEntry(speaker, text, timestamp, true);
      this.transcriptContainer.appendChild(entry);
      this.entries.push({ speaker, text, timestamp });
    }

    // Auto-scroll to bottom
    this.scrollToBottom();
  }

  createTranscriptEntry(speaker, text, timestamp, isFinal) {
    const entry = document.createElement('div');
    entry.className = 'transcript-entry';
    if (!isFinal) {
      entry.classList.add('partial');
    }

    const speakerDiv = document.createElement('div');
    speakerDiv.className = 'speaker';
    speakerDiv.innerHTML = `${speaker} <span class="timestamp">${timestamp}</span>`;

    const textDiv = document.createElement('div');
    textDiv.className = 'text';
    textDiv.textContent = text;

    entry.appendChild(speakerDiv);
    entry.appendChild(textDiv);

    return entry;
  }

  scrollToBottom() {
    this.transcriptContainer.scrollTop = this.transcriptContainer.scrollHeight;
  }

  clear() {
    this.entries = [];
    this.lastPartialIndex = -1;
    this.transcriptContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🎙️</div>
        <div class="empty-state-text">Transcript cleared</div>
        <div class="empty-state-subtext">Start recording to see new transcriptions</div>
      </div>
    `;
  }

  copyToClipboard() {
    if (this.entries.length === 0) {
      return;
    }

    let text = '';
    this.entries.forEach(entry => {
      text += `[${entry.timestamp}] ${entry.speaker}:\n${entry.text}\n\n`;
    });

    navigator.clipboard.writeText(text).then(() => {
      // Show feedback
      const originalText = this.copyBtn.textContent;
      this.copyBtn.textContent = '✓ Copied!';
      setTimeout(() => {
        this.copyBtn.textContent = originalText;
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy:', err);
    });
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new TranscriptWindow();
});
