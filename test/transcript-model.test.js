const test = require('node:test');
const assert = require('node:assert/strict');
const { TranscriptModel, isSpecialToken } = require('../src/renderer/transcript-model.js');

const NOW = new Date(2026, 0, 1, 10, 0, 0);
const tok = (text, isFinal, speaker) => ({ text, is_final: isFinal, speaker });

test('final tokens of one speaker join into one turn', () => {
  const model = new TranscriptModel();
  model.apply([tok('Dobar', true, '1'), tok(' dan', true, '1')], NOW);
  model.apply([tok(',', true, '1'), tok(' svima', true, '1')], NOW);
  assert.equal(model.segments.length, 1);
  assert.equal(model.segments[0].text, 'Dobar dan, svima');
});

test('a new speaker starts a new turn', () => {
  const model = new TranscriptModel();
  const { changed } = model.apply([tok('Zdravo', true, '1'), tok(' Ćao', true, '2')], NOW);
  assert.deepEqual(model.segments.map((s) => [s.speaker, s.text]), [['1', 'Zdravo'], ['2', 'Ćao']]);
  assert.deepEqual(changed.map((c) => c.index), [0, 1]);
});

test('non-final tokens are interim text and get replaced by the next response', () => {
  const model = new TranscriptModel();
  let update = model.apply([tok('Hello', true, '1'), tok(' wor', false, '1')], NOW);
  assert.deepEqual(update.interim, { speaker: '1', text: 'wor' });
  update = model.apply([tok(' world', true, '1')], NOW);
  assert.equal(update.interim, null);
  assert.equal(model.segments[0].text, 'Hello world');
});

test('control tokens such as <end> are skipped', () => {
  assert.ok(isSpecialToken('<end>'));
  assert.ok(!isSpecialToken('end'));
  const model = new TranscriptModel();
  model.apply([tok('Kraj', true, '1'), tok('<end>', true)], NOW);
  assert.deepEqual(model.segments.map((s) => s.text), ['Kraj']);
});

test('without diarization the text forms one turn, and toText lists it', () => {
  const model = new TranscriptModel();
  model.apply([tok('Test', true), tok(' one', true)], NOW);
  const text = model.toText({ language: 'en', diarization: false });
  assert.match(text, /Speaker diarization: disabled/);
  assert.match(text, /\] Speaker:\nTest one\n/);
});
