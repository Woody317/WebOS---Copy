// Electron 主进程入口（CommonJS 版）
// 这里直接实现原本 electron-main.js 的逻辑，
// 避免打包后 require ESModule 报错导致应用不显示窗口。

const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const os = require('os')

let mainWindow
let selectedPath = null
let serverStarted = false

const port = 3000

// 获取本机 IP
function getLocalIP() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return 'localhost'
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true
    }
  })

  // app.isPackaged 为 false 表示开发环境，通过 electron . 启动
  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    // 生产环境：加载打包后的文件
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'))
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // 创建菜单
  createMenu()

  // 启动 Express 服务器
  startServer()
}

function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '选择共享文件夹',
          accelerator: 'CmdOrCtrl+O',
          click: selectFolder
        },
        { type: 'separator' },
        { label: '退出', accelerator: 'CmdOrCtrl+Q', role: 'quit' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' }
      ]
    },
    {
      label: '查看',
      submenu: [
        { label: '重新加载', role: 'reload' },
        { label: '强制重新加载', role: 'forceReload' },
        { type: 'separator' },
        { label: '开发者工具', role: 'toggleDevTools' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于',
          click: () => {
            if (!mainWindow) return
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于 WebOS Share',
              message: 'WebOS Share v1.0.0',
              detail: '个人共享操作系统\n\n电脑和手机通过局域网共享同一份文件'
            })
          }
        }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

async function selectFolder() {
  if (!mainWindow) return

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: '选择共享文件夹'
  })

  if (!result.canceled && result.filePaths.length > 0) {
    selectedPath = result.filePaths[0]
    mainWindow.webContents.send('folder-selected', selectedPath)

    // 服务器目前在同一进程中运行，暂不支持热切换共享目录
    // 如需生效可在 UI 中提示用户重启应用
  }
}

async function startServer() {
  if (serverStarted) return
  serverStarted = true

  try {
    const { pathToFileURL } = require('url')

    // 开发环境：直接使用源码目录
    // 打包环境：从 app.asar.unpacked 中加载 server 目录
    const serverRoot = app.isPackaged
      ? path.join(process.resourcesPath, 'app.asar.unpacked', 'server')
      : path.join(__dirname, 'server')

    const serverPath = path.join(serverRoot, 'index.js')
    const serverUrl = pathToFileURL(serverPath).href

    // 在 Electron 进程中直接加载 ESM 服务器入口
    await import(serverUrl)
  } catch (err) {
    console.error('服务器启动失败:', err)
    if (mainWindow) {
      mainWindow.webContents.openDevTools()
    }
  }
}

// 使用 whenReady 避免因为异步加载导致错过 ready 事件
app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow()
  }
})

// IPC 处理器
ipcMain.handle('get-server-info', () => {
  return {
    ip: getLocalIP(),
    port: port,
    hostname: os.hostname()
  }
})

ipcMain.handle('get-selected-path', () => {
  return selectedPath || path.join(app.getPath('documents'), 'WebOS-Shared')
})

ipcMain.on('set-selected-path', (event, filePath) => {
  selectedPath = filePath
  selectFolder()
})

