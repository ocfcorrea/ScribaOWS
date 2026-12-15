const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { downloadVerified } = require('../lib/downloads');

async function fixtureServer(payload) {
  const server = http.createServer((request, response) => {
    const range = request.headers.range;
    const offset = range ? Number(/^bytes=(\d+)-$/.exec(range)?.[1] ?? -1) : 0;
    if (offset < 0 || offset > payload.length) {
      response.writeHead(416).end();
      return;
    }
    const body = payload.subarray(offset);
    response.writeHead(range ? 206 : 200, {
      'content-length': body.length,
      ...(range ? { 'content-range': `bytes ${offset}-${payload.length - 1}/${payload.length}` } : {}),
    }).end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/fixture` };
}

test('retoma download parcial e valida o SHA-256 final', async (t) => {
  const payload = Buffer.from('fixture sintética para teste de retomada');
  const { server, url } = await fixtureServer(payload);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'scriba-download-test-'));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true });
  });
  const destination = path.join(root, 'fixture.bin');
  await fs.writeFile(`${destination}.part`, payload.subarray(0, 9));
  const digest = createHash('sha256').update(payload).digest('hex');
  await downloadVerified(url, destination, payload.length, digest, 'fixture sintética', undefined, () => {});
  assert.deepEqual(await fs.readFile(destination), payload);
  await assert.rejects(fs.access(`${destination}.part`));
});

test('remove download parcial quando o hash não confere', async (t) => {
  const payload = Buffer.from('fixture sintética inválida');
  const { server, url } = await fixtureServer(payload);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'scriba-download-test-'));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true });
  });
  const destination = path.join(root, 'fixture.bin');
  await assert.rejects(
    downloadVerified(url, destination, payload.length, '0'.repeat(64), 'fixture sintética', undefined, () => {}),
    /integridade/i,
  );
  await assert.rejects(fs.access(`${destination}.part`));
});
