const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');

test('interrompe um worker de capturas e devolve estado cancelado', async () => {
  const buildRoot = path.resolve(__dirname, '..', '.build');
  fs.mkdirSync(buildRoot, { recursive: true });
  const testRoot = fs.mkdtempSync(path.join(buildRoot, 'cancel-test-'));
  const mediaPath = path.join(testRoot, 'synthetic.mp4');
  fs.writeFileSync(mediaPath, 'synthetic fixture');
  const outputDir = path.join(testRoot, 'output');
  fs.mkdirSync(outputDir);

  const handlers = new Map();
  let workerStarted;
  const started = new Promise((resolve) => { workerStarted = resolve; });
  const app = {
    isPackaged: false,
    setName() {}, setPath() {}, on() {},
    getPath() { return testRoot; },
    whenReady() { return new Promise(() => {}); },
  };
  const electron = {
    app, safeStorage: {}, BrowserWindow: class {},
    dialog: { showOpenDialog: async (_window, options) => ({ canceled: false, filePaths: options.properties.includes('openDirectory') ? [outputDir] : [mediaPath] }) },
    ipcMain: { handle(name, handler) { handlers.set(name, handler); } },
    protocol: { registerSchemesAsPrivileged() {} },
    session: {},
  };
  const originalLoad = Module._load;
  Module._load = function load(request, parent, isMain) {
    if (request === 'electron') return electron;
    if (request === 'node:child_process') return { spawn: (_executable, args) => {
      const child = new EventEmitter();
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.exitCode = null;
      child.kill = () => {
        child.exitCode = 1;
        queueMicrotask(() => child.emit('close', 1));
        return true;
      };
      if (args.includes('--probe')) {
        queueMicrotask(() => {
          child.stdout.write('{"ready":true}\n');
          child.exitCode = 0;
          child.emit('close', 0);
        });
      } else if (args.includes('screenshots')) queueMicrotask(workerStarted);
      return child;
    } };
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    require('../main');
    const event = { senderFrame: { url: 'app://ui/index.html' } };
    const media = await handlers.get('media:select')(event);
    await handlers.get('output:select')(event);
    const job = handlers.get('transcription:start')(event, { mode: 'screenshots', ids: [media[0].id] });
    await started;
    assert.deepEqual(handlers.get('transcription:cancel')(event), { accepted: true });
    assert.deepEqual(await job, { canceled: true, interrupted: true });
  } finally {
    Module._load = originalLoad;
    assert.equal(path.dirname(testRoot), buildRoot);
    fs.rmSync(testRoot, { recursive: true, force: true });
  }
});
