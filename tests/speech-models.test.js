const test = require('node:test');
const assert = require('node:assert/strict');
const { FASTER_WHISPER_MODELS, fasterWhisperModelInfo } = require('../lib/speech-models');

test('revisões de modelos faster-whisper ficam fixadas em commits imutáveis', () => {
  assert.deepEqual(Object.keys(FASTER_WHISPER_MODELS).sort(), [
    'base', 'large-v3', 'large-v3-turbo', 'medium', 'small', 'tiny',
  ]);
  for (const info of Object.values(FASTER_WHISPER_MODELS)) {
    assert.match(info.repository, /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);
    assert.match(info.revision, /^[a-f0-9]{40}$/);
  }
  assert.equal(fasterWhisperModelInfo('modelo-inexistente'), null);
});
