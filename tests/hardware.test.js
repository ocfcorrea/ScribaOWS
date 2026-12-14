const test = require('node:test');
const assert = require('node:assert/strict');
const { recommendSpeechModel, MODEL_DOWNLOAD_BYTES } = require('../lib/hardware');

const gb = 1024 ** 3;

test('recomenda modelos menores em computadores sem CUDA', () => {
  assert.equal(recommendSpeechModel({ ramFreeBytes: 1.5 * gb }), 'tiny');
  assert.equal(recommendSpeechModel({ ramFreeBytes: 3 * gb }), 'base');
  assert.equal(recommendSpeechModel({ ramFreeBytes: 7 * gb }), 'small');
});

test('considera VRAM livre e respeita CPU escolhida', () => {
  const machine = { ramFreeBytes: 6 * gb, vramFreeBytes: 6 * gb, cudaAvailable: true };
  assert.equal(recommendSpeechModel(machine), 'large-v3-turbo');
  assert.equal(recommendSpeechModel(machine, 'cpu'), 'small');
  assert.equal(recommendSpeechModel({ ...machine, vramFreeBytes: 1 * gb }), 'small');
});

test('estima download somente para modelos da lista permitida', () => {
  assert.ok(MODEL_DOWNLOAD_BYTES.tiny < MODEL_DOWNLOAD_BYTES['large-v3']);
  assert.equal(MODEL_DOWNLOAD_BYTES.unknown, undefined);
});
