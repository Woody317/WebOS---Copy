import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electron', {
  getServerInfo: () => ipcRenderer.invoke('get-server-info'),
  getSelectedPath: () => ipcRenderer.invoke('get-selected-path'),
  setSelectedPath: (path) => ipcRenderer.send('set-selected-path', path),
  getShutdownAnimationEnabled: () => ipcRenderer.invoke('settings:get-shutdown-animation-enabled'),
  setShutdownAnimationEnabled: (enabled) =>
    ipcRenderer.invoke('settings:set-shutdown-animation-enabled', Boolean(enabled)),
  getCloudflaredTunnelStatus: () => ipcRenderer.invoke('settings:tunnel:get-status'),
  startCloudflaredTunnel: () => ipcRenderer.invoke('settings:tunnel:start'),
  stopCloudflaredTunnel: () => ipcRenderer.invoke('settings:tunnel:stop'),
  onCloudflaredTunnelStatus: (callback) => {
    if (typeof callback !== 'function') {
      return () => {}
    }

    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('settings:tunnel-status', listener)
    return () => ipcRenderer.removeListener('settings:tunnel-status', listener)
  },
  onFolderSelected: (callback) => ipcRenderer.on('folder-selected', (event, path) => callback(path))
})
