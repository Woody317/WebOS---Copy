import express from 'express'
import cors from 'cors'
import fileRoutes from './routes/files.js'
import authRoutes from './routes/auth.js'
import searchRoutes from './routes/search.js'
import tasksRoutes from './routes/tasks.js'
import challengesRoutes from './routes/challenges.js'
import { authenticate } from './middleware/auth.js'
import WebSocketManager from './lib/websocket.js'
import path from 'path'
import { fileURLToPath } from 'url'
import os from 'os'
import { createServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3000

// 获取共享文件夹路径
const sharedPath = process.argv[2] || path.join(os.homedir(), 'WebOS-Shared')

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
app.use(express.static(path.join(__dirname, '../dist')))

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

// 服务器信息 API
app.get('/api/server-info', (req, res) => {
  const interfaces = os.networkInterfaces()
  let ip = 'localhost'
  
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ip = iface.address
        break
      }
    }
  }

  res.json({
    ip: ip,
    port: PORT,
    hostname: os.hostname(),
    platform: os.platform(),
    sharedPath: sharedPath
  })
})

// SPA 路由回退
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'))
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

// 启动服务器
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════════╗
║   WebOS Share 服务器已启动              ║
║                                        ║
║   共享目录: ${sharedPath.padEnd(22)}║
║   服务地址: http://0.0.0.0:${PORT}        ║
║   WebSocket: ws://0.0.0.0:${PORT}         ║
║                                        ║
║   本地访问: http://localhost:${PORT}      ║
╚════════════════════════════════════════╝
  `)
})

// 优雅关闭
process.on('SIGINT', () => {
  console.log('\n服务器关闭中...')
  wsManager.stopWatcher()
  httpServer.close(() => {
    process.exit(0)
  })
})
