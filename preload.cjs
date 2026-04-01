// CommonJS preload script so Electron can require it safely in packaged builds.

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  getServerInfo: () => ipcRenderer.invoke('get-server-info'),
  getSelectedPath: () => ipcRenderer.invoke('get-selected-path'),
  setSelectedPath: (dirPath) => ipcRenderer.send('set-selected-path', dirPath),
  onFolderSelected: (callback) => {
    ipcRenderer.on('folder-selected', (event, dirPath) => callback(dirPath))
  }
})
