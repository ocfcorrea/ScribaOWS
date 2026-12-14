const test = require('node:test');
const assert = require('node:assert/strict');
const { createReviewDocument, reviewPage, applyReviewEdits, renderReviewDocument, applyReviewToSubtitles } = require('../lib/review-transcript');

test('preserva timestamps e conteúdo original ao aplicar revisão de texto', () => {
  const original = 'Idioma: pt\n[00:00:01] Nome incorrreto.\n[00:00:05] Segunda linha.\n';
  const document = createReviewDocument(original);
  const page = reviewPage(document, 0);
  assert.equal(page.total, 2);
  applyReviewEdits(document, 0, [
    { index: 0, text: 'Nome correto.' },
    { index: 1, text: 'Segunda linha.' },
  ]);
  assert.equal(renderReviewDocument(document), 'Idioma: pt\n[00:00:01] Nome correto.\n[00:00:05] Segunda linha.\n');
  assert.equal(document.changed, true);
  assert.ok(original.includes('incorrreto'));
  const srt = '1\n00:00:01,000 --> 00:00:02,000\nNome incorrreto.\n\n2\n00:00:05,000 --> 00:00:06,000\nSegunda linha.\n';
  assert.ok(applyReviewToSubtitles(srt, document).includes('00:00:01,000 --> 00:00:02,000\nNome correto.'));
});

test('recusa alteração dos índices ou inserção de linhas na revisão', () => {
  const document = createReviewDocument('[00:00:01] Texto original.');
  assert.throws(() => applyReviewEdits(document, 0, [{ index: 2, text: 'Troca' }]), /inválido/);
  assert.throws(() => applyReviewEdits(document, 0, [{ index: 0, text: 'Outra linha\n[00:00:02] falsa' }]), /inválido/);
  assert.equal(renderReviewDocument(document), '[00:00:01] Texto original.');
});
