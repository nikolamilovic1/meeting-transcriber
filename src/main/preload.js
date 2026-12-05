const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openTranscriptWindow: () => ipcRenderer.invoke('open-transcript-window'),
  sendTranscriptUpdate: (data) => ipcRenderer.invoke('send-transcript-update', data),
  clearTranscript: () => ipcRenderer.invoke('clear-transcript'),
  saveTranscript: (content) => ipcRenderer.invoke('save-transcript', content),
  onTranscriptUpdate: (callback) => ipcRenderer.on('transcript-update', (event, data) => callback(data)),
  onClearTranscript: (callback) => ipcRenderer.on('clear-transcript', callback)
});
