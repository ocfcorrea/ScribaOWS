const test = require('node:test');
const assert = require('node:assert/strict');
const { visualContextByFile, mergeTranscriptWithVisual } = require('../lib/visual-context');

test('insere OCR na posição cronológica sem alterar a transcrição original', () => {
  const original = 'Idioma detectado: pt\n[00:00:01] Primeiro assunto.\n[00:00:08] Segundo assunto.';
  const manifest = { files: ['sintetico.mp4'], captures: [
    { file_index: 1, local_seconds: 3, ocr_text: 'Prazo: sexta-feira' },
    { file_index: 1, local_seconds: 3.5, ocr_text: 'Prazo: sexta-feira' },
  ] };
  const result = mergeTranscriptWithVisual(original, visualContextByFile(manifest)[0]);
  assert.ok(result.indexOf('Primeiro assunto') < result.indexOf('Prazo: sexta-feira'));
  assert.ok(result.indexOf('Prazo: sexta-feira') < result.indexOf('Segundo assunto'));
  assert.equal(result.match(/Prazo: sexta-feira/g).length, 1);
  assert.ok(!original.includes('Prazo'));
});

test('limita o texto visual enviado à análise', () => {
  const captures = Array.from({ length: 10 }, (_, index) => ({ file_index: 1, local_seconds: index, ocr_text: `slide ${index} ` + 'x'.repeat(800) }));
  const context = visualContextByFile({ files: ['sintetico.mp4'], captures }, 1700);
  assert.equal(context[0].length, 2);
});
