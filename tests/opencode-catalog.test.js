const test = require('node:test');
const assert = require('node:assert/strict');
const { parseOpenCodeCatalog } = require('../lib/opencode-catalog');

test('lista apenas modelos de chat compatíveis e marca os gratuitos como indisponíveis', () => {
  const models = parseOpenCodeCatalog({ data: [
    { id: 'claude-haiku', name: 'Haiku', type: 'chat', api: { messages: {} }, cost: { text: { input: { price: 1 }, output: { price: 5 } } } },
    { id: 'free-chat-free', name: 'Grátis', type: 'chat', api: { 'chat-completions': {} }, cost: { text: { input: { price: 0 }, output: { price: 0 } } } },
    { id: 'embedding-only', type: 'embedding', api: { embeddings: {} } },
    { id: 'gpt-responses', type: 'chat', api: { responses: {} } },
  ] });
  assert.deepEqual(models.map(({ id, protocol, externalAvailable }) => ({ id, protocol, externalAvailable })), [
    { id: 'free-chat-free', protocol: 'chat', externalAvailable: false },
    { id: 'claude-haiku', protocol: 'anthropic', externalAvailable: true },
  ]);
});

test('rejeita resposta de catálogo inválida', () => {
  assert.throws(() => parseOpenCodeCatalog({ data: null }), /inválida/);
});
