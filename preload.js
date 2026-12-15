const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('localApp', Object.freeze({
  selectMedia: () => ipcRenderer.invoke('media:select'),
  forgetMedia: (id) => ipcRenderer.invoke('media:forget', id),
  clearMedia: () => ipcRenderer.invoke('media:clear'),
  selectOutput: () => ipcRenderer.invoke('output:select'),
  getDefaultOutput: () => ipcRenderer.invoke('output:default'),
  getCompletionStatus: () => ipcRenderer.invoke('output:completion-status'),
  openCompletedOutput: () => ipcRenderer.invoke('output:open-completed'),
  getCapabilities: () => ipcRenderer.invoke('app:capabilities'),
  getDiagnostics: () => ipcRenderer.invoke('app:diagnostics'),
  recheckComponents: () => ipcRenderer.invoke('app:recheck'),
  getPreferences: () => ipcRenderer.invoke('preferences:get'),
  savePreferences: (preferences) => ipcRenderer.invoke('preferences:save', preferences),
  getErrorReportContext: () => ipcRenderer.invoke('error-report:context'),
  copyErrorReport: (report) => ipcRenderer.invoke('error-report:copy', report),
  openErrorReportForm: () => ipcRenderer.invoke('error-report:open-form'),
  listOpenCodeModels: () => ipcRenderer.invoke('remote-ai:opencode-models'),
  saveRemoteAiConfig: (config) => ipcRenderer.invoke('remote-ai:save', config),
  testRemoteAiConfig: () => ipcRenderer.invoke('remote-ai:test'),
  deleteRemoteAiConfig: () => ipcRenderer.invoke('remote-ai:delete'),
  startTranscription: (options) => ipcRenderer.invoke('transcription:start', options),
  cancelTranscription: () => ipcRenderer.invoke('transcription:cancel'),
  getReviewPage: (page) => ipcRenderer.invoke('review:page', page),
  saveReviewPage: (page, edits) => ipcRenderer.invoke('review:save-page', page, edits),
  finishReview: () => ipcRenderer.invoke('review:finish'),
  onTranscriptionProgress: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('transcription:progress', listener);
    return () => ipcRenderer.removeListener('transcription:progress', listener);
  },
  onLanguageModelProgress: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('llm:progress', listener);
    return () => ipcRenderer.removeListener('llm:progress', listener);
  },
}));
