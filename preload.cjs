// CommonJS preload script so Electron can require it safely in packaged builds.

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electron', {
  // 服务器相关
  getServerInfo: () => ipcRenderer.invoke('get-server-info'),
  getSelectedPath: () => ipcRenderer.invoke('get-selected-path'),
  setSelectedPath: (dirPath) => ipcRenderer.send('set-selected-path', dirPath),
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
  onFolderSelected: (callback) => {
    ipcRenderer.on('folder-selected', (event, dirPath) => callback(dirPath))
  },

  // 系统能力：信息 & 快捷动作（受主进程白名单控制）
  getSystemInfo: () => ipcRenderer.invoke('system:get-info'),
  launchSystemAction: (actionKey) => ipcRenderer.invoke('system:launch-action', actionKey)
})
