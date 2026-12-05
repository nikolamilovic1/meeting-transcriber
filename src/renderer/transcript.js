// Transcript window: shows finalized speaker turns and the text that is still being recognized.
class TranscriptWindow {
  constructor() {
    this.container = document.getElementById('transcriptContainer');
    this.clearBtn = document.getElementById('clearBtn');
    this.copyBtn = document.getElementById('copyBtn');
    this.segments = []; // by index, as sent by the main window
    this.segmentEls = [];
    this.interimEl = null;

    window.electronAPI.onTranscriptUpdate((update) => this.render(update));
    window.electronAPI.onClearTranscript(() => this.clear());
    this.clearBtn.addEventListener('click', () => this.clear());
    this.copyBtn.addEventListener('click', () => this.copyToClipboard());
  }

  render({ changed, interim }) {
    this.container.querySelector('.empty-state')?.remove();

    for (const segment of changed) {
      this.segments[segment.index] = segment;
      let el = this.segmentEls[segment.index];
      if (!el) {
        el = this.createEntry();
        this.container.insertBefore(el, this.interimEl); // before the interim line, or at the end
        this.segmentEls[segment.index] = el;
      }
      this.fill(el, segment);
    }

    if (interim) {
      if (!this.interimEl) {
        this.interimEl = this.createEntry();
        this.interimEl.classList.add('partial');
        this.container.appendChild(this.interimEl);
      }
      this.fill(this.interimEl, { ...interim, time: '' });
    } else if (this.interimEl) {
      this.interimEl.remove();
      this.interimEl = null;
    }
    this.container.scrollTop = this.container.scrollHeight;
  }

  createEntry() {
    const entry = document.createElement('div');
    entry.className = 'transcript-entry';
    const speaker = document.createElement('div');
    speaker.className = 'speaker';
    const name = document.createElement('span');
    const time = document.createElement('span');
    time.className = 'timestamp';
    speaker.append(name, ' ', time);
    const text = document.createElement('div');
    text.className = 'text';
    entry.append(speaker, text);
    return entry;
  }

  fill(el, { speaker, text, time }) {
    // textContent, not innerHTML: transcript text comes from the network
    const [name, , stamp] = el.querySelector('.speaker').childNodes;
    name.textContent = speakerLabel(speaker);
    stamp.textContent = time || '';
    el.querySelector('.text').textContent = text;
  }

  clear() {
    this.segments = [];
    this.segmentEls = [];
    this.interimEl = null;
    this.container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-text">Transcript cleared</div>
        <div class="empty-state-subtext">New speech will appear here</div>
      </div>`;
  }

  copyToClipboard() {
    const text = this.segments
      .filter(Boolean)
      .map((s) => `[${s.time}] ${speakerLabel(s.speaker)}:\n${s.text.trim()}\n`)
      .join('\n');
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      const original = this.copyBtn.textContent;
      this.copyBtn.textContent = 'Copied';
      setTimeout(() => { this.copyBtn.textContent = original; }, 2000);
    }).catch((err) => console.error('Failed to copy:', err));
  }
}

document.addEventListener('DOMContentLoaded', () => new TranscriptWindow());
