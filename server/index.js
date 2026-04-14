import express from 'express'
import cors from 'cors'
import fileRoutes from './routes/files.js'
import authRoutes from './routes/auth.js'
import searchRoutes from './routes/search.js'
import tasksRoutes from './routes/tasks.js'
import challengesRoutes from './routes/challenges.js'
import remoteRoutes from './routes/remote.js'
import { authenticate } from './middleware/auth.js'
import WebSocketManager from './lib/websocket.js'
import path from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import fs from 'fs'
import { createServer, request as httpRequest } from 'http'
import { Server as SocketIOServer } from 'socket.io'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3000
const DEV_WEB_PORT = Number(process.env.WEBOS_DEV_WEB_PORT || 5173)
const IS_EMBEDDED_SERVER = String(process.env.WEBOS_EMBEDDED_SERVER || '').trim() === '1'

const resolveClientDist = () => {
  const candidateDirs = [
    process.env.WEBOS_CLIENT_DIST,
    path.join(__dirname, '../dist/web'),
    path.join(__dirname, '../dist'),
    path.join(process.cwd(), 'dist/web'),
    path.join(process.cwd(), 'dist')
  ]

  if (process.resourcesPath) {
    candidateDirs.push(
      path.join(process.resourcesPath, 'app.asar', 'dist'),
      path.join(process.resourcesPath, 'app.asar.unpacked', 'dist'),
      path.join(process.resourcesPath, 'dist')
    )
  }

  const seen = new Set()

  for (const candidate of candidateDirs) {
    const rawDir = String(candidate || '').trim()
    if (!rawDir) continue

    const normalizedDir = path.normalize(rawDir)
    if (seen.has(normalizedDir)) continue
    seen.add(normalizedDir)

    const indexPath = path.join(normalizedDir, 'index.html')
    if (fs.existsSync(indexPath)) {
      return {
        distDir: normalizedDir,
        distIndexPath: indexPath,
        hasBuiltClient: true
      }
    }
  }

  return {
    distDir: '',
    distIndexPath: '',
    hasBuiltClient: false
  }
}

const { distDir, distIndexPath, hasBuiltClient } = resolveClientDist()

const VIRTUAL_IFACE_REGEX = /(virtual|vmware|vbox|docker|hyper-v|vethernet|loopback|tailscale|zerotier|tap|tun|bridge)/i
const WIFI_IFACE_REGEX = /(wi-?fi|wlan|wireless|airport|wl)/i
const ETHERNET_IFACE_REGEX = /(ethernet|^eth\d*|^en\d*|^enp\d*|^ens\d*|^eno\d*|lan)/i
const MOBILE_IFACE_REGEX = /(wwan|cell|mobile|lte|4g|5g)/i

// 获取共享文件夹路径
// 优先使用环境变量（便于在 Electron 主进程中通过 import 启动服务器），
// 其次使用命令行参数，最后回退到用户目录下的默认路径。
const sharedPath = process.env.WEBOS_SHARED_PATH || process.argv[2] || path.join(os.homedir(), 'WebOS-Shared')

// 中间件
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

// 增大请求体限制
app.use(express.json({ limit: '500mb' }))
app.use(express.urlencoded({ limit: '500mb', extended: true }))

// 添加请求日志中间件（用于调试）
app.use((req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.path}`)
  }
  next()
})

// 静态文件服务（Vite 构建的文件）
if (hasBuiltClient && distDir) {
  app.use(express.static(distDir))
}

// 认证 API 路由（无需保护）
app.use('/api/auth', authRoutes)

// 搜索 API 路由（需要认证）
app.use('/api/search', authenticate, searchRoutes(sharedPath))

// 文件 API 路由（需要认证）
app.use('/api/files', authenticate, fileRoutes(sharedPath))

// 任务管理 API 路由（需要认证）
app.use('/api/tasks', authenticate, tasksRoutes)

// 每日挑战 API 路由（需要认证）
app.use('/api/challenges', authenticate, challengesRoutes)

// 远程控制 API 路由（需要认证）
app.use('/api/remote', authenticate, remoteRoutes)

const classifyInterfaceType = (name = '') => {
  if (WIFI_IFACE_REGEX.test(name)) return 'wifi'
  if (ETHERNET_IFACE_REGEX.test(name)) return 'ethernet'
  if (MOBILE_IFACE_REGEX.test(name)) return 'cellular'
  return 'unknown'
}

const scoreInterface = (name = '') => {
  let score = 10
  if (VIRTUAL_IFACE_REGEX.test(name)) score -= 100

  const type = classifyInterfaceType(name)
  if (type === 'wifi') score += 80
  if (type === 'ethernet') score += 60
  if (type === 'cellular') score += 40

  return score
}

const resolveNetworkSnapshot = () => {
  const interfaces = os.networkInterfaces()
  const candidates = []

  for (const [name, list] of Object.entries(interfaces)) {
    for (const iface of list || []) {
      if (iface.family !== 'IPv4' || iface.internal) continue
      candidates.push({
        name,
        ip: iface.address,
        mac: iface.mac,
        type: classifyInterfaceType(name),
        score: scoreInterface(name)
      })
    }
  }

  candidates.sort((a, b) => b.score - a.score)
  const primary = candidates[0] || null

  return {
    ip: primary?.ip || 'localhost',
    interfaceName: primary?.name || 'unknown',
    interfaceType: primary?.type || 'unknown'
  }
}

// 服务器信息 API
app.get('/api/server-info', (req, res) => {
  const network = resolveNetworkSnapshot()

  res.json({
    ip: network.ip,
    interfaceName: network.interfaceName,
    interfaceType: network.interfaceType,
    port: PORT,
    hostname: os.hostname(),
    platform: os.platform(),
    sharedPath: sharedPath
  })
})

const renderClientUnavailablePage = (res) => {
  res.status(503).setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end(`<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>WebOS Share 未就绪</title>
    <style>
      body { font-family: Segoe UI, Arial, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; }
      .wrap { max-width: 720px; margin: 40px auto; padding: 20px; }
      .card { background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 20px; }
      h1 { margin: 0 0 8px; font-size: 22px; }
      p { margin: 8px 0; line-height: 1.6; color: #cbd5e1; }
      code { background: #1e293b; border: 1px solid #334155; padding: 2px 6px; border-radius: 6px; }
      ul { margin: 10px 0 0; padding-left: 18px; }
      li { margin: 6px 0; color: #cbd5e1; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="card">
        <h1>WebOS Share 前端未就绪</h1>
        <p>当前 3000 端口后端已启动，但前端页面未构建且开发服务器不可用。</p>
        <ul>
          <li>开发模式：先启动 <code>npm run dev:full</code>（会自动打开 5173）</li>
          <li>生产模式：先执行 <code>npm run build</code> 生成 <code>dist</code></li>
          <li>然后手机访问：<code>http://你的电脑IP:${PORT}</code></li>
        </ul>
      </div>
    </div>
  </body>
</html>`)
}

const proxyToDevServer = (req, res) => {
  const proxyReq = httpRequest(
    {
      hostname: '127.0.0.1',
      port: DEV_WEB_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: {
        ...req.headers,
        host: `127.0.0.1:${DEV_WEB_PORT}`
      }
    },
    (proxyRes) => {
      const statusCode = proxyRes.statusCode || 502
      res.status(statusCode)

      for (const [key, value] of Object.entries(proxyRes.headers || {})) {
        if (value !== undefined) {
          res.setHeader(key, value)
        }
      }

      proxyRes.pipe(res)
    }
  )

  proxyReq.on('error', () => {
    renderClientUnavailablePage(res)
  })

  if (req.method === 'GET' || req.method === 'HEAD' || req.readableEnded) {
    proxyReq.end()
    return
  }

  req.pipe(proxyReq)
}

// 非 API 请求：优先返回打包页面；若未构建则代理到 Vite 开发服务
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    next()
    return
  }

  if (hasBuiltClient) {
    res.sendFile(distIndexPath)
    return
  }

  proxyToDevServer(req, res)
})

// 错误处理
app.use((err, req, res, next) => {
  console.error('Error:', err)
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  })
})

// 创建 HTTP 服务器和 Socket.io 实例
const httpServer = createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  transports: ['websocket', 'polling']
})

// 初始化 WebSocket 管理器
const wsManager = new WebSocketManager(io, sharedPath)

// 将 wsManager 存储到 app.locals，以便路由可以访问
app.locals.wsManager = wsManager

httpServer.on('error', (error) => {
  if (error?.code === 'EADDRINUSE') {
    console.error(`\n[SERVER] ❌ 端口 ${PORT} 已被占用，无法启动 WebOS Share 后端服务。`)
    console.error('[SERVER] 👉 请先关闭已占用该端口的进程，或修改 PORT 环境变量后重试。\n')

    if (!IS_EMBEDDED_SERVER) {
      process.exit(1)
    }

    return
  }

  console.error('[SERVER] ❌ 启动失败:', error)

  if (!IS_EMBEDDED_SERVER) {
    process.exit(1)
  }
})

// 启动服务器
httpServer.listen(PORT, '0.0.0.0', () => {
  const network = resolveNetworkSnapshot()
  const lanUrl = `http://${network.ip}:${PORT}`
  const frontendSource = hasBuiltClient ? distIndexPath : `dev-proxy:127.0.0.1:${DEV_WEB_PORT}`

  console.log(`
╔════════════════════════════════════════╗
║   WebOS Share 服务器已启动              ║
║                                        ║
║   共享目录: ${sharedPath.padEnd(22)}║
║   服务地址: http://0.0.0.0:${PORT}        ║
║   WebSocket: ws://0.0.0.0:${PORT}         ║
║                                        ║
║   本地访问: http://localhost:${PORT}      ║
║   手机访问: ${lanUrl.padEnd(29)}║
╚════════════════════════════════════════╝
  `)

  console.log(`[WEB] Frontend source: ${frontendSource}`)
})

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n服务器关闭中...')
  wsManager.stopWatcher()
  httpServer.close(() => {
    process.exit(0)
  })
})
