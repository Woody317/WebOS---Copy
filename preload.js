import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electron', {
  getServerInfo: () => ipcRenderer.invoke('get-server-info'),
  getSelectedPath: () => ipcRenderer.invoke('get-selected-path'),
  setSelectedPath: (path) => ipcRenderer.send('set-selected-path', path),
  onFolderSelected: (callback) => ipcRenderer.on('folder-selected', (event, path) => callback(path))
})
