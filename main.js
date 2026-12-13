const { app, BrowserWindow, dialog, ipcMain, protocol, session } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

app.setName('Transcricao Local');
app.setPath('userData', path.join(app.getPath('appData'), 'Transcricao Local'));
const trustedOrigin = 'app://ui';
const rendererRoot = path.join(__dirname, 'src', 'renderer');
const workerPath = path.join(__dirname, 'worker', 'transcribe.py');
const pythonPath = process.env.TRANSCRICAO_PYTHON || path.join(__dirname, '.venv', 'Scripts', 'python.exe');
const selectedPaths = new Map();
let outputPath = null;
let modelDirectory = null;
let mainWindow = null;
let transcriptionRunning = false;

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: false } },
]);

function assertTrustedSender(event) {
  if (!event.senderFrame || !event.senderFrame.url.startsWith(`${trustedOrigin}/`)) {
    throw new Error('Origem da solicitação não autorizada.');
  }
}

function sendProgress(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('transcription:progress', payload);
  }
}

async function probeWorker() {
  try {
    await fs.access(pythonPath);
  } catch {
    return { transcriptionReady: false, cudaAvailable: false, setupRequired: true };
  }
  return new Promise((resolve) => {
    const child = spawn(pythonPath, [workerPath, '--check', '--download-root', modelDirectory], {
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({ transcriptionReady: false, cudaAvailable: false, setupRequired: true });
    }, 10000);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.once('error', () => {
      clearTimeout(timer);
      resolve({ transcriptionReady: false, cudaAvailable: false, setupRequired: true });
    });
    child.once('close', (code) => {
      clearTimeout(timer);
      try {
        const state = JSON.parse(output.trim());
        resolve({ ...state, setupRequired: code !== 0 || !state.transcriptionReady });
      } catch {
        resolve({ transcriptionReady: false, cudaAvailable: false, setupRequired: true });
      }
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 850,
    minWidth: 900,
    minHeight: 680,
    backgroundColor: '#f5f7fa',
    title: 'Transcrição Local',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${trustedOrigin}/`)) event.preventDefault();
  });
  mainWindow.loadURL(`${trustedOrigin}/index.html`);
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  modelDirectory = path.join(app.getPath('userData'), 'models');
  await fs.mkdir(modelDirectory, { recursive: true });
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    if (url.hostname !== 'ui' || request.method !== 'GET') {
      return new Response('Not found', { status: 404 });
    }
    const allowedAssets = new Map([
      ['/index.html', 'text/html; charset=utf-8'],
      ['/styles.css', 'text/css; charset=utf-8'],
      ['/renderer.js', 'text/javascript; charset=utf-8'],
    ]);
    const contentType = allowedAssets.get(url.pathname);
    if (!contentType) return new Response('Not found', { status: 404 });
    try {
      const contents = await fs.readFile(path.join(rendererRoot, url.pathname.slice(1)));
      return new Response(contents, { headers: { 'Content-Type': contentType } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });

  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  createWindow();
});

ipcMain.handle('media:select', async (event) => {
  assertTrustedSender(event);
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Selecione gravações para processar',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Áudio e vídeo', extensions: ['mp4', 'm4v', 'mov', 'mkv', 'avi', 'webm', 'mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'wma'] }],
  });
  if (result.canceled) return [];

  const entries = [];
  for (const filePath of result.filePaths) {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) continue;
    const id = randomUUID();
    selectedPaths.set(id, filePath);
    entries.push({ id, name: path.basename(filePath), size: stat.size });
  }
  return entries;
});

ipcMain.handle('media:forget', (event, id) => {
  assertTrustedSender(event);
  if (typeof id !== 'string') return false;
  return selectedPaths.delete(id);
});

ipcMain.handle('media:clear', (event) => {
  assertTrustedSender(event);
  selectedPaths.clear();
  return true;
});

ipcMain.handle('output:select', async (event) => {
  assertTrustedSender(event);
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Escolha onde salvar os resultados',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  outputPath = result.filePaths[0];
  return path.basename(outputPath);
});

ipcMain.handle('app:capabilities', async (event) => {
  assertTrustedSender(event);
  const state = await probeWorker();
  return { ...state, networkRequestsEnabled: false };
});

function modelCacheExists(model) {
  const modelName = model === 'large-v3-turbo'
    ? 'models--Systran--faster-whisper-large-v3-turbo'
    : `models--Systran--faster-whisper-${model}`;
  return fs.access(path.join(modelDirectory, modelName, 'snapshots')).then(() => true, () => false);
}

function runWorker(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(pythonPath, args, {
      cwd: __dirname,
      windowsHide: true,
      shell: false,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, HF_HUB_DISABLE_TELEMETRY: '1' },
    });
    let buffer = '';
    let errorMessage = null;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        try {
          const event = JSON.parse(line);
          if (event.type === 'error') errorMessage = event.message;
          if (['status', 'file-start', 'progress', 'complete', 'error'].includes(event.type)) {
            sendProgress({ type: event.type, index: event.index, count: event.count, percent: event.percent, message: event.message, device: event.device });
          }
        } catch {
          // stdout inválido do worker é descartado; não é um canal de log de dados do usuário.
        }
      }
    });
    child.once('error', () => reject(new Error('Não foi possível iniciar o mecanismo local.')));
    child.once('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(errorMessage || 'O mecanismo local foi interrompido.'));
    });
  });
}

ipcMain.handle('transcription:start', async (event, options) => {
  assertTrustedSender(event);
  if (transcriptionRunning) throw new Error('Já existe um processamento em andamento.');
  if (!options || options.mode !== 'transcript') throw new Error('Este tipo de resultado ainda não foi integrado.');
  if (!Array.isArray(options.ids) || options.ids.length === 0 || options.ids.length > 50) throw new Error('Selecione de 1 a 50 gravações.');
  if (!outputPath) throw new Error('Escolha uma pasta de saída.');
  const model = ['tiny', 'base', 'small', 'medium', 'large-v3', 'large-v3-turbo'].includes(options.model) ? options.model : 'small';
  const device = ['auto', 'cuda', 'cpu'].includes(options.device) ? options.device : 'auto';
  const language = ['auto', 'pt', 'en', 'es', 'fr'].includes(options.language) ? options.language : 'auto';
  const inputPaths = options.ids.map((id) => selectedPaths.get(id));
  if (inputPaths.some((item) => !item)) throw new Error('A seleção de arquivos expirou. Selecione novamente.');

  const capabilities = await probeWorker();
  if (!capabilities.transcriptionReady) throw new Error('Instale o mecanismo local pelo comando indicado no README e reinicie o aplicativo.');
  if (device === 'cuda' && !capabilities.cudaAvailable) throw new Error('O suporte NVIDIA não está instalado ou não foi detectado. Use Automático/CPU ou instale os componentes GPU.');

  if (!(await modelCacheExists(model))) {
    const confirmation = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      buttons: ['Baixar o modelo', 'Cancelar'],
      defaultId: 0,
      cancelId: 1,
      title: 'Download inicial do modelo',
      message: `O modelo de fala “${model}” ainda não está neste computador.`,
      detail: 'Para continuar, o aplicativo baixará os pesos do modelo do Hugging Face e os guardará localmente. Nenhum vídeo, áudio ou transcrição será enviado. Depois do download, a transcrição pode funcionar sem internet.',
    });
    if (confirmation.response !== 0) return { canceled: true };
  }

  transcriptionRunning = true;
  try {
    const args = [workerPath, '--output-dir', outputPath, '--model', model, '--device', device, '--language', language, '--download-root', modelDirectory];
    for (const inputPath of inputPaths) args.push('--input', inputPath);
    await runWorker(args);
    return { completed: true, count: inputPaths.length };
  } catch (error) {
    sendProgress({ type: 'error', message: error.message });
    throw error;
  } finally {
    transcriptionRunning = false;
  }
});

app.on('window-all-closed', () => {
  selectedPaths.clear();
  outputPath = null;
  if (process.platform !== 'darwin') app.quit();
});
