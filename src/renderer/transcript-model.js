// Turns the token stream of Soniox real-time transcription into speaker turns.
// Loaded with a <script> tag in the renderer and with require() in the tests.
(function (root) {
  // Control markers such as <end> or <fin> are not speech
  const isSpecialToken = (text) => /^<[a-z_]+>$/i.test(text.trim());

  const speakerLabel = (speaker) => (speaker ? `Speaker ${speaker}` : 'Speaker');

  class TranscriptModel {
    constructor() {
      this.segments = []; // finalized turns: { speaker, text, time }
      this.interim = null; // text that may still change: { speaker, text }
    }

    // Applies the tokens of one Soniox response.
    // Final tokens arrive once and are appended; non-final tokens are re-sent with
    // every response, so they replace the previous interim text.
    // Returns the finalized segments that changed (with their index) and the interim text.
    apply(tokens, now = new Date()) {
      const changed = new Set();
      let interimText = '';
      let interimSpeaker = null;

      for (const token of tokens) {
        if (!token.text || isSpecialToken(token.text)) continue;
        const speaker = token.speaker ?? null;
        if (token.is_final) {
          changed.add(this._appendFinal(token.text, speaker, now));
        } else {
          if (!interimText) interimSpeaker = speaker;
          interimText += token.text;
        }
      }

      const text = interimText.trimStart();
      this.interim = text ? { speaker: interimSpeaker, text } : null;
      return {
        changed: [...changed].map((index) => ({ index, ...this.segments[index] })),
        interim: this.interim,
      };
    }

    _appendFinal(text, speaker, now) {
      const last = this.segments[this.segments.length - 1];
      if (last && last.speaker === speaker) {
        last.text += text;
      } else {
        this.segments.push({ speaker, text: text.trimStart(), time: now.toLocaleTimeString() });
      }
      return this.segments.length - 1;
    }

    toText({ language, diarization }) {
      const header = [
        'Meeting Transcript',
        `Generated: ${new Date().toLocaleString()}`,
        `Language: ${language}`,
        `Speaker diarization: ${diarization ? 'enabled' : 'disabled'}`,
        '='.repeat(80),
        '',
      ];
      const body = this.segments.map((s) => `[${s.time}] ${speakerLabel(s.speaker)}:\n${s.text.trim()}\n`);
      return [...header, ...body].join('\n');
    }
  }

  const api = { TranscriptModel, speakerLabel, isSpecialToken };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    Object.assign(root, api);
  }
})(typeof window !== 'undefined' ? window : globalThis);
