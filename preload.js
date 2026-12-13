const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('localApp', Object.freeze({
  selectMedia: () => ipcRenderer.invoke('media:select'),
  forgetMedia: (id) => ipcRenderer.invoke('media:forget', id),
  clearMedia: () => ipcRenderer.invoke('media:clear'),
  selectOutput: () => ipcRenderer.invoke('output:select'),
  getCapabilities: () => ipcRenderer.invoke('app:capabilities'),
}));
