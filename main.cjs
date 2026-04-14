// Electron 主进程入口（CommonJS 版）
// 这里直接实现原本 electron-main.js 的逻辑，
// 避免打包后 require ESModule 报错导致应用不显示窗口。

const { app, BrowserWindow, Menu, ipcMain, dialog, shell, session } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const os = require('os')
const fs = require('fs')
const net = require('net')

let mainWindow
let splashWindow
let shutdownWindow
let selectedPath = null
let serverStarted = false
let revealFallbackTimer = null
let mainRevealTriggered = false
let bootUseSplash = false
let bootStartedAt = 0
let shutdownInProgress = false
let allowAppQuit = false

function normalizePort(value, fallback = 3000) {
  const num = Number(value)
  if (Number.isInteger(num) && num > 0 && num <= 65535) {
    return num
  }
  return fallback
}

let activePort = normalizePort(process.env.PORT, 3000)
// 启动速度优化：默认不再强制等待过久，仍可通过环境变量覆盖。
const SPLASH_MIN_DURATION_MS = Number(process.env.WEBOS_SPLASH_MIN_MS || 900)
const SPLASH_MAX_WAIT_MS = Number(process.env.WEBOS_SPLASH_MAX_WAIT_MS || 9000)
const SPLASH_FINISH_FALLBACK_MS = Number(process.env.WEBOS_SPLASH_FINISH_FALLBACK_MS || 900)
const SHUTDOWN_FINISH_FALLBACK_MS = Number(process.env.WEBOS_SHUTDOWN_FALLBACK_MS || 4200)
const DEFAULT_SHUTDOWN_ANIMATION_ENABLED = process.env.WEBOS_ENABLE_SHUTDOWN_ANIMATION === '1'
const APP_PREFERENCES_FILE = 'webos-preferences.json'
const parsedPortSearchLimit = Number(process.env.WEBOS_PORT_SEARCH_LIMIT || 20)
const EMBEDDED_PORT_SEARCH_LIMIT = Number.isFinite(parsedPortSearchLimit)
  ? Math.max(0, Math.floor(parsedPortSearchLimit))
  : 20
const RUNTIME_SESSION_DATA_DIR = path.join(os.tmpdir(), 'WebOSShare', 'SessionData')

const appPreferences = {
  shutdownAnimationEnabled: DEFAULT_SHUTDOWN_ANIMATION_ENABLED
}

const CLOUDFLARED_COMMAND = process.env.WEBOS_CLOUDFLARED_COMMAND || 'cloudflared'
const CLOUDFLARE_TUNNEL_URL_REGEX = /https?:\/\/[a-z0-9-]+\.trycloudflare\.com(?:\/[^\s"']*)?/i

let cloudflaredProcess = null
let cloudflaredOutputRemainder = ''
let tunnelStopRequested = false
let appExitInProgress = false
const tunnelState = {
  status: 'idle',
  url: '',
  error: '',
  targetUrl: '',
  pid: null,
  updatedAt: Date.now()
}

function getTunnelTargetUrl() {
  return `http://127.0.0.1:${activePort}`
}

function getTunnelStatusSnapshot() {
  return {
    status: tunnelState.status,
    url: tunnelState.url,
    error: tunnelState.error,
    targetUrl: getTunnelTargetUrl(),
    pid: cloudflaredProcess?.pid || null,
    updatedAt: tunnelState.updatedAt
  }
}

function broadcastTunnelStatus() {
  const payload = getTunnelStatusSnapshot()

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settings:tunnel-status', payload)
  }
}

function setTunnelState(nextState = {}) {
  Object.assign(tunnelState, nextState)
  tunnelState.targetUrl = getTunnelTargetUrl()
  tunnelState.pid = cloudflaredProcess?.pid || null
  tunnelState.updatedAt = Date.now()
  broadcastTunnelStatus()
}

function parseCloudflareTunnelUrl(rawLine) {
  const line = String(rawLine || '')
  const match = line.match(CLOUDFLARE_TUNNEL_URL_REGEX)
  return match ? match[0] : ''
}

function handleCloudflaredLine(rawLine) {
  const line = String(rawLine || '').trim()
  if (!line) return

  const url = parseCloudflareTunnelUrl(line)
  if (url) {
    setTunnelState({
      status: 'running',
      url,
      error: ''
    })
    return
  }

  if (tunnelState.status === 'starting' && /\b(error|failed|failure|unable)\b/i.test(line)) {
    setTunnelState({ error: line })
  }
}

function handleCloudflaredOutput(rawChunk) {
  const chunk = String(rawChunk || '')
  if (!chunk) return

  cloudflaredOutputRemainder += chunk
  const lines = cloudflaredOutputRemainder.split(/\r?\n/)
  cloudflaredOutputRemainder = lines.pop() || ''

  for (const line of lines) {
    handleCloudflaredLine(line)
  }
}

function terminateCloudflaredProcessNow() {
  if (!cloudflaredProcess || !cloudflaredProcess.pid) {
    return
  }

  tunnelStopRequested = true

  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(cloudflaredProcess.pid), '/t', '/f'], {
        windowsHide: true,
        stdio: 'ignore'
      })
    } else {
      cloudflaredProcess.kill('SIGTERM')
    }
  } catch (err) {
    console.warn('终止 cloudflared 失败:', err?.message || err)
  }
}

async function startCloudflaredTunnel() {
  if (cloudflaredProcess && !cloudflaredProcess.killed) {
    return getTunnelStatusSnapshot()
  }

  tunnelStopRequested = false
  cloudflaredOutputRemainder = ''

  setTunnelState({
    status: 'starting',
    url: '',
    error: '',
    targetUrl: getTunnelTargetUrl()
  })

  try {
    const child = spawn(
      CLOUDFLARED_COMMAND,
      ['tunnel', '--url', getTunnelTargetUrl(), '--no-autoupdate'],
      {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      }
    )

    cloudflaredProcess = child
    setTunnelState({ pid: child.pid || null })

    child.stdout?.on('data', handleCloudflaredOutput)
    child.stderr?.on('data', handleCloudflaredOutput)

    child.once('error', (err) => {
      if (cloudflaredProcess === child) {
        cloudflaredProcess = null
      }

      setTunnelState({
        status: 'error',
        url: '',
        error: `cloudflared 启动失败: ${err?.message || err}`,
        pid: null
      })
    })

    child.once('exit', (code, signal) => {
      if (cloudflaredOutputRemainder) {
        handleCloudflaredLine(cloudflaredOutputRemainder)
        cloudflaredOutputRemainder = ''
      }

      if (cloudflaredProcess === child) {
        cloudflaredProcess = null
      }

      if (tunnelStopRequested || appExitInProgress) {
        tunnelStopRequested = false
        setTunnelState({
          status: 'idle',
          url: '',
          error: '',
          pid: null
        })
        return
      }

      const exitLabel = Number.isInteger(code)
        ? `退出码 ${code}`
        : `信号 ${signal || 'unknown'}`

      setTunnelState({
        status: 'error',
        url: '',
        pid: null,
        error:
          tunnelState.error ||
          (tunnelState.status === 'running'
            ? `临时隧道已断开（${exitLabel}）`
            : `临时隧道启动失败（${exitLabel}）`)
      })
    })
  } catch (err) {
    cloudflaredProcess = null
    setTunnelState({
      status: 'error',
      url: '',
      error: `cloudflared 启动异常: ${err?.message || err}`,
      pid: null
    })
  }

  return getTunnelStatusSnapshot()
}

async function stopCloudflaredTunnel() {
  if (!cloudflaredProcess) {
    setTunnelState({
      status: 'idle',
      url: '',
      error: '',
      pid: null
    })
    return getTunnelStatusSnapshot()
  }

  const child = cloudflaredProcess
  tunnelStopRequested = true
  setTunnelState({ status: 'stopping', error: '' })

  const exited = await new Promise((resolve) => {
    let settled = false
    const settle = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    const timeoutId = setTimeout(() => settle(false), 3000)

    child.once('exit', () => {
      clearTimeout(timeoutId)
      settle(true)
    })

    try {
      if (process.platform === 'win32' && child.pid) {
        const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
          windowsHide: true,
          stdio: 'ignore'
        })
        killer.once('error', () => {
          clearTimeout(timeoutId)
          settle(false)
        })
      } else {
        child.kill('SIGTERM')
      }
    } catch (err) {
      clearTimeout(timeoutId)
      settle(false)
    }
  })

  if (!exited && cloudflaredProcess === child) {
    setTunnelState({
      status: 'error',
      error: '关闭 cloudflared 超时，请检查进程状态。',
      pid: child.pid || null
    })
  }

  return getTunnelStatusSnapshot()
}

function ensureWritableDir(dirPath) {
  try {
    fs.mkdirSync(dirPath, { recursive: true })
    const probePath = path.join(dirPath, `.probe-${process.pid}`)
    fs.writeFileSync(probePath, 'ok', 'utf8')
    fs.unlinkSync(probePath)
    return true
  } catch (err) {
    return false
  }
}

function configureChromiumStoragePaths() {
  const canUseRuntimeSession = ensureWritableDir(RUNTIME_SESSION_DATA_DIR)

  if (canUseRuntimeSession) {
    try {
      app.setPath('sessionData', RUNTIME_SESSION_DATA_DIR)
    } catch (err) {
      console.warn('设置 sessionData 目录失败:', err?.message || err)
    }

    const cacheDir = path.join(RUNTIME_SESSION_DATA_DIR, 'Cache')
    if (ensureWritableDir(cacheDir)) {
      app.commandLine.appendSwitch('disk-cache-dir', cacheDir)
    }
  } else {
    console.warn('无法初始化可写缓存目录，Chromium 将使用默认路径')
  }

  // 在部分 Windows 环境中可避免 GPU 缓存目录迁移失败导致的启动阻塞。
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
}

configureChromiumStoragePaths()

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
  process.exit(0)
}

function resolveBundledIndexPath() {
  const bundledIndexPath = path.join(__dirname, 'dist', 'web', 'index.html')
  if (fs.existsSync(bundledIndexPath)) {
    return bundledIndexPath
  }

  const legacyBundledIndexPath = path.join(__dirname, 'dist', 'index.html')
  if (fs.existsSync(legacyBundledIndexPath)) {
    return legacyBundledIndexPath
  }

  return ''
}

function loadBundledRenderer(targetWindow) {
  const indexPath = resolveBundledIndexPath()
  if (!indexPath) {
    return false
  }

  targetWindow.loadFile(indexPath)
  return true
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function normalizeAppPreferences(raw) {
  const fallback = {
    shutdownAnimationEnabled: DEFAULT_SHUTDOWN_ANIMATION_ENABLED
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback
  }

  return {
    shutdownAnimationEnabled:
      typeof raw.shutdownAnimationEnabled === 'boolean'
        ? raw.shutdownAnimationEnabled
        : fallback.shutdownAnimationEnabled
  }
}

function getAppPreferencesPath() {
  return path.join(app.getPath('userData'), APP_PREFERENCES_FILE)
}

function loadAppPreferences() {
  try {
    const filePath = getAppPreferencesPath()

    if (!fs.existsSync(filePath)) {
      saveAppPreferences()
      return
    }

    const text = fs.readFileSync(filePath, 'utf8')
    const parsed = JSON.parse(text || '{}')
    Object.assign(appPreferences, normalizeAppPreferences(parsed))
  } catch (err) {
    console.warn('加载应用偏好失败，使用默认配置:', err?.message || err)
    Object.assign(appPreferences, normalizeAppPreferences({}))
    saveAppPreferences()
  }
}

function saveAppPreferences() {
  try {
    const filePath = getAppPreferencesPath()
    fs.mkdirSync(path.dirname(filePath), { recursive: true })
    fs.writeFileSync(filePath, JSON.stringify(appPreferences, null, 2), 'utf8')
  } catch (err) {
    console.warn('保存应用偏好失败:', err?.message || err)
  }
}

function isShutdownAnimationEnabled() {
  return Boolean(appPreferences.shutdownAnimationEnabled)
}

function resolveStartupAnimationPath() {
  const candidates = [
    path.join(__dirname, 'splash', 'startup-animation.html'),
    path.join(__dirname, 'ExtraSource', 'startup-animation.html')
  ]

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate
    }
  }

  return ''
}

function resolveShutdownAnimationPath() {
  const candidates = [
    path.join(__dirname, 'splash', 'shutdown-animation.html'),
    path.join(__dirname, 'ExtraSource', 'shutdown-animation.html')
  ]

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate
    }
  }

  return ''
}

function createSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) return

  const startupAnimationPath = resolveStartupAnimationPath()
  if (!startupAnimationPath) {
    console.warn('未找到启动动画文件，跳过启动遮罩')
    return
  }

  splashWindow = new BrowserWindow({
    width: 980,
    height: 620,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    movable: false,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#040915',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false
    }
  })

  splashWindow.setMenuBarVisibility(false)
  splashWindow.removeMenu()

  splashWindow.once('ready-to-show', () => {
    if (!splashWindow || splashWindow.isDestroyed()) return
    splashWindow.show()
  })

  splashWindow.on('closed', () => {
    splashWindow = null
  })

  splashWindow.loadFile(startupAnimationPath).catch((err) => {
    console.error('启动动画加载失败:', err)
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.destroy()
    }
  })
}

function closeSplashWindow() {
  if (!splashWindow || splashWindow.isDestroyed()) return
  splashWindow.destroy()
}

function createShutdownWindow(sourceWindow = null) {
  if (shutdownWindow && !shutdownWindow.isDestroyed()) {
    return Promise.resolve(true)
  }

  const shutdownAnimationPath = resolveShutdownAnimationPath()
  if (!shutdownAnimationPath) {
    console.warn('未找到关闭动画文件，退出时将直接关闭应用')
    return Promise.resolve(false)
  }

  const hasSourceWindow = Boolean(sourceWindow && !sourceWindow.isDestroyed())
  const sourceBounds = hasSourceWindow ? sourceWindow.getBounds() : null

  const shutdownWindowOptions = {
    width: Math.max(800, sourceBounds?.width || 980),
    height: Math.max(560, sourceBounds?.height || 620),
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    movable: false,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#000000',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false
    }
  }

  if (sourceBounds && Number.isFinite(sourceBounds.x) && Number.isFinite(sourceBounds.y)) {
    shutdownWindowOptions.x = sourceBounds.x
    shutdownWindowOptions.y = sourceBounds.y
  }

  shutdownWindow = new BrowserWindow(shutdownWindowOptions)

  shutdownWindow.setMenuBarVisibility(false)
  shutdownWindow.removeMenu()

  if (hasSourceWindow && sourceWindow.isMaximized()) {
    shutdownWindow.maximize()
  }

  return new Promise((resolve) => {
    let settled = false
    const settle = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    shutdownWindow.once('ready-to-show', () => {
      if (!shutdownWindow || shutdownWindow.isDestroyed()) {
        settle(false)
        return
      }

      shutdownWindow.show()
      settle(true)
    })

    shutdownWindow.webContents.once('did-finish-load', () => {
      settle(true)
    })

    shutdownWindow.on('closed', () => {
      shutdownWindow = null
      settle(false)
    })

    shutdownWindow.loadFile(shutdownAnimationPath).catch((err) => {
      console.error('关闭动画加载失败:', err)
      if (shutdownWindow && !shutdownWindow.isDestroyed()) {
        shutdownWindow.destroy()
      } else {
        settle(false)
      }
    })
  })
}

function closeShutdownWindow() {
  if (!shutdownWindow || shutdownWindow.isDestroyed()) return
  shutdownWindow.destroy()
}

async function playShutdownFinalPhase() {
  if (!shutdownWindow || shutdownWindow.isDestroyed()) {
    await delay(SHUTDOWN_FINISH_FALLBACK_MS)
    return
  }

  let waitMs = SHUTDOWN_FINISH_FALLBACK_MS

  try {
    const rawWaitMs = await shutdownWindow.webContents.executeJavaScript(
      `(() => {
        if (typeof window.__WEBOS_SHUTDOWN_START === 'function') {
          return window.__WEBOS_SHUTDOWN_START()
        }

        if (typeof window.play === 'function') {
          window.play()
          return 0
        }

        return 0
      })()`,
      true
    )

    const parsed = Number(rawWaitMs)
    if (Number.isFinite(parsed) && parsed > 0) {
      waitMs = Math.max(0, Math.min(10000, parsed))
    }
  } catch (err) {
    console.warn('触发关闭动画失败，将使用兜底等待:', err?.message || err)
  }

  if (waitMs > 0) {
    await delay(waitMs)
  }
}

async function requestAppQuitWithAnimation() {
  if (allowAppQuit || shutdownInProgress) {
    return
  }

  shutdownInProgress = true

  try {
    closeSplashWindow()

    const sourceWindow = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null

    const opened = await createShutdownWindow(sourceWindow)
    if (opened && sourceWindow && !sourceWindow.isDestroyed()) {
      sourceWindow.hide()
    }

    if (opened) {
      await playShutdownFinalPhase()
    }
  } catch (err) {
    console.error('关闭动画执行失败:', err)
  } finally {
    allowAppQuit = true
    closeShutdownWindow()
    app.quit()
  }
}

async function playSplashFinalPhase() {
  if (!splashWindow || splashWindow.isDestroyed()) return

  try {
    const rawWaitMs = await splashWindow.webContents.executeJavaScript(
      `(() => {
        if (typeof window.__WEBOS_SPLASH_FINISH === 'function') {
          return window.__WEBOS_SPLASH_FINISH()
        }
        return 0
      })()`,
      true
    )

    const parsed = Number(rawWaitMs)
    const waitMs = Number.isFinite(parsed)
      ? Math.max(0, Math.min(10000, parsed))
      : SPLASH_FINISH_FALLBACK_MS

    if (waitMs > 0) {
      await delay(waitMs)
    }
  } catch (err) {
    console.warn('触发启动动画收尾阶段失败，将使用兜底等待:', err?.message || err)
    await delay(SPLASH_FINISH_FALLBACK_MS)
  }
}

async function revealMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return

  if (bootUseSplash) {
    const elapsed = Date.now() - bootStartedAt
    const remain = Math.max(0, SPLASH_MIN_DURATION_MS - elapsed)
    if (remain > 0) {
      await delay(remain)
    }

    if (splashWindow && !splashWindow.isDestroyed()) {
      await playSplashFinalPhase()
    }
  }

  if (!mainWindow || mainWindow.isDestroyed()) return

  mainWindow.show()
  mainWindow.focus()
  closeSplashWindow()
  bootUseSplash = false
}

function triggerMainReveal() {
  if (mainRevealTriggered) return
  mainRevealTriggered = true

  if (revealFallbackTimer) {
    clearTimeout(revealFallbackTimer)
    revealFallbackTimer = null
  }

  void revealMainWindow()
}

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

function canListenOnPort(portToCheck) {
  return new Promise((resolve) => {
    const tester = net.createServer()
    tester.unref()

    tester.once('error', () => {
      resolve(false)
    })

    tester.once('listening', () => {
      tester.close(() => resolve(true))
    })

    tester.listen(portToCheck, '127.0.0.1')
  })
}

async function resolveAvailablePort(preferredPort) {
  const basePort = normalizePort(preferredPort, 3000)

  for (let offset = 0; offset <= EMBEDDED_PORT_SEARCH_LIMIT; offset += 1) {
    const candidate = basePort + offset
    if (candidate > 65535) break

    const available = await canListenOnPort(candidate)
    if (available) {
      return candidate
    }
  }

  return basePort
}

function createWindow(options = {}) {
  const { useSplash = false } = options

  bootUseSplash = useSplash && Boolean(splashWindow && !splashWindow.isDestroyed())
  bootStartedAt = Date.now()
  mainRevealTriggered = false

  if (revealFallbackTimer) {
    clearTimeout(revealFallbackTimer)
    revealFallbackTimer = null
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    backgroundColor: '#040915',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true
    }
  })

  let devFallbackTried = false

  mainWindow.once('ready-to-show', triggerMainReveal)
  mainWindow.webContents.once('did-finish-load', triggerMainReveal)
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame) return

    console.error('主窗口加载失败:', errorCode, errorDescription, validatedURL)

    const urlText = String(validatedURL || '')
    const isDevServerUrl = urlText.includes('localhost:5173') || urlText.includes('127.0.0.1:5173')

    if (!app.isPackaged && !devFallbackTried && isDevServerUrl) {
      devFallbackTried = true
      const switched = loadBundledRenderer(mainWindow)

      if (switched) {
        console.warn('开发服务器不可用，已回退到本地构建页面 dist/web')
        return
      }
    }

    triggerMainReveal()
  })

  revealFallbackTimer = setTimeout(() => {
    console.warn(`主窗口加载超时（>${SPLASH_MAX_WAIT_MS}ms），强制显示`)
    triggerMainReveal()
  }, SPLASH_MAX_WAIT_MS)

  // app.isPackaged 为 false 表示开发环境，通过 electron . 启动
  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    // 生产环境：优先加载 dist/web，兼容旧版本 dist/index.html。
    const switched = loadBundledRenderer(mainWindow)
    if (!switched) {
      console.error('未找到可用的前端构建页面（dist/web/index.html 或 dist/index.html）')
    }
  }

  mainWindow.on('close', (event) => {
    // macOS 保持默认行为（关闭窗口但不强制退出应用）。
    if (process.platform === 'darwin' || !isShutdownAnimationEnabled()) {
      return
    }

    if (allowAppQuit) {
      return
    }

    event.preventDefault()
    if (!shutdownInProgress) {
      void requestAppQuitWithAnimation()
    }
  })

  mainWindow.on('closed', () => {
    if (revealFallbackTimer) {
      clearTimeout(revealFallbackTimer)
      revealFallbackTimer = null
    }

    closeSplashWindow()
    closeShutdownWindow()

    mainWindow = null
  })

  // 创建菜单
  createMenu()

  // 启动 Express 服务器（稍作延迟，避免阻塞窗口首次显示）
  setTimeout(() => {
    startServer().catch((err) => {
      console.error('服务器启动失败:', err)
      if (mainWindow) {
        mainWindow.webContents.openDevTools()
      }
    })
  }, 200)
}

function setupPermissionHandlers() {
  try {
    const ses = session && session.defaultSession
    if (!ses || typeof ses.setPermissionRequestHandler !== 'function') {
      return
    }

    if (typeof ses.isDestroyed === 'function' && ses.isDestroyed()) {
      return
    }

    ses.setPermissionRequestHandler((webContents, permission, callback) => {
      if (permission === 'geolocation') {
        callback(true)
      } else {
        callback(false)
      }
    })
  } catch (err) {
    console.error('初始化权限处理器失败:', err)
  }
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

    const preferredPort = normalizePort(process.env.PORT || activePort, activePort)
    const resolvedPort = await resolveAvailablePort(preferredPort)

    if (resolvedPort !== preferredPort) {
      console.warn(
        `[SERVER] 端口 ${preferredPort} 已被占用，已自动切换到 ${resolvedPort}（嵌入式模式）。`
      )
    }

    activePort = resolvedPort
    process.env.PORT = String(activePort)

    // 显式标记：当前后端运行于 Electron 进程内，不应因端口占用直接退出整个应用。
    process.env.WEBOS_EMBEDDED_SERVER = '1'

    // 显式传递前端构建目录给后端，优先使用 dist/web。
    process.env.WEBOS_CLIENT_DIST = path.join(__dirname, 'dist', 'web')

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
app.whenReady().then(() => {
  try {
    loadAppPreferences()
  } catch (err) {
    console.error('加载应用偏好时出错:', err)
  }

  try {
    setupPermissionHandlers()
  } catch (err) {
    console.error('设置权限处理器时出错:', err)
  }

  createSplashWindow()
  createWindow({ useSplash: true })
})

app.on('second-instance', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return

  if (mainWindow.isMinimized()) {
    mainWindow.restore()
  }

  if (!mainWindow.isVisible()) {
    mainWindow.show()
  }

  mainWindow.focus()
})

app.on('before-quit', () => {
  appExitInProgress = true
  terminateCloudflaredProcessNow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow({ useSplash: false })
    return
  }

  if (!mainWindow.isVisible()) {
    mainWindow.show()
  }
})

// IPC 处理器
ipcMain.handle('get-server-info', () => {
  return {
    ip: getLocalIP(),
    port: activePort,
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

ipcMain.handle('settings:get-shutdown-animation-enabled', () => {
  return {
    enabled: isShutdownAnimationEnabled()
  }
})

ipcMain.handle('settings:set-shutdown-animation-enabled', (_event, enabled) => {
  appPreferences.shutdownAnimationEnabled = Boolean(enabled)
  saveAppPreferences()

  return {
    enabled: isShutdownAnimationEnabled()
  }
})

ipcMain.handle('settings:tunnel:get-status', () => {
  return getTunnelStatusSnapshot()
})

ipcMain.handle('settings:tunnel:start', async () => {
  return startCloudflaredTunnel()
})

ipcMain.handle('settings:tunnel:stop', async () => {
  return stopCloudflaredTunnel()
})

// 系统信息 & 动作
ipcMain.handle('system:get-info', () => {
  const totalMem = os.totalmem()
  const freeMem = os.freemem()
  const cpus = os.cpus() || []

  return {
    hostname: os.hostname(),
    platform: os.platform(),
    release: os.release(),
    arch: os.arch(),
    cpuModel: cpus[0]?.model || 'Unknown CPU',
    cpuCount: cpus.length,
    totalMem,
    freeMem,
    usedMem: totalMem - freeMem
  }
})

ipcMain.handle('system:launch-action', (event, actionKey) => {
  try {
    switch (actionKey) {
      case 'open-shared-folder': {
        const dir = selectedPath || path.join(app.getPath('documents'), 'WebOS-Shared')
        shell.openPath(dir)
        return true
      }
      case 'open-downloads': {
        shell.openPath(app.getPath('downloads'))
        return true
      }
      case 'open-documents': {
        shell.openPath(app.getPath('documents'))
        return true
      }
      case 'open-notepad': {
        // 仅在 Windows 上尝试启动记事本
        if (process.platform === 'win32') {
          spawn('notepad.exe', [], { detached: true, stdio: 'ignore' }).unref()
          return true
        }
        return false
      }
      default:
        return false
    }
  } catch (err) {
    console.error('系统动作执行失败:', actionKey, err)
    return false
  }
})

