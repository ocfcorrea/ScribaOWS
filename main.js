const { app, BrowserWindow, dialog, ipcMain, protocol, session } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const trustedOrigin = 'app://ui';
const rendererRoot = path.join(__dirname, 'src', 'renderer');
const selectedPaths = new Map();
let outputPath = null;
let mainWindow = null;

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: false } },
]);

function assertTrustedSender(event) {
  if (!event.senderFrame || !event.senderFrame.url.startsWith(`${trustedOrigin}/`)) {
    throw new Error('Origem da solicitação não autorizada.');
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 820,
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

ipcMain.handle('app:capabilities', (event) => {
  assertTrustedSender(event);
  return { transcriptionEngineReady: false, networkRequestsEnabled: false };
});

app.on('window-all-closed', () => {
  selectedPaths.clear();
  outputPath = null;
  if (process.platform !== 'darwin') app.quit();
});
