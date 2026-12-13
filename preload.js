const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('localApp', Object.freeze({
  selectMedia: () => ipcRenderer.invoke('media:select'),
  forgetMedia: (id) => ipcRenderer.invoke('media:forget', id),
  clearMedia: () => ipcRenderer.invoke('media:clear'),
  selectOutput: () => ipcRenderer.invoke('output:select'),
  getCapabilities: () => ipcRenderer.invoke('app:capabilities'),
  startTranscription: (options) => ipcRenderer.invoke('transcription:start', options),
  onTranscriptionProgress: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('transcription:progress', listener);
    return () => ipcRenderer.removeListener('transcription:progress', listener);
  },
}));
