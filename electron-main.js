import { app, BrowserWindow, Menu, ipcMain, dialog } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'
import os from 'os'
import fs from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let mainWindow
let serverProcess
let selectedPath = null

const isDev = process.env.VITE_DEV_SERVER_URL !== undefined
const port = 3000

// 获取本机 IP
function getLocalIP() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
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

  // 开发环境：加载本地开发服务器
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    // 生产环境：优先加载 dist/web，兼容旧版本 dist/index.html。
    const bundledIndexPath = path.join(__dirname, 'dist', 'web', 'index.html')
    const legacyBundledIndexPath = path.join(__dirname, 'dist', 'index.html')
    const indexPath = fs.existsSync(bundledIndexPath) ? bundledIndexPath : legacyBundledIndexPath
    mainWindow.loadFile(indexPath)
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
    
    // 重启服务器
    if (serverProcess) {
      serverProcess.kill()
    }
    startServer()
  }
}

function startServer() {
  const args = ['server/index.js']
  if (selectedPath) {
    args.push(selectedPath)
  }

  serverProcess = spawn('node', args, {
    cwd: __dirname,
    stdio: 'inherit'
  })

  serverProcess.on('error', (err) => {
    console.error('服务器启动失败:', err)
  })

  serverProcess.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`服务器异常退出，代码: ${code}`)
    }
  })
}

app.on('ready', createWindow)

app.on('window-all-closed', () => {
  // 清理资源
  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill()
  }
  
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
