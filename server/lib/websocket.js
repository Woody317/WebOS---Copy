/**
 * WebSocket 实时同步服务
 * 管理文件系统事件的实时推送到所有连接的客户端
 */

import chokidar from 'chokidar'
import path from 'path'

class WebSocketManager {
  constructor(io, sharedPath) {
    this.io = io
    this.sharedPath = sharedPath
    this.watcher = null
    this.clients = new Map()
    this.devices = new Map()  // 存储设备信息
    this.debounceTimers = new Map()

    this.init()
  }

  /**
   * 初始化 WebSocket 事件
   */
  init() {
    this.io.on('connection', (socket) => {
      console.log(`✅ 客户端连接: ${socket.id}`)
      
      // 收集设备信息
      const deviceInfo = {
        id: socket.id,
        userAgent: socket.handshake.headers['user-agent'] || 'Unknown',
        ip: socket.handshake.address,
        connectedAt: new Date().toISOString(),
        name: this.getDeviceName(socket.handshake.headers['user-agent']),
        lastActivity: new Date().toISOString(),
        batterySupported: false,
        batteryLevel: null,
        batteryCharging: false,
        batteryUpdatedAt: null
      }

      this.clients.set(socket.id, {
        id: socket.id,
        connectedAt: new Date()
      })

      this.devices.set(socket.id, deviceInfo)

      // 发送连接成功消息
      socket.emit('connected', {
        message: 'WebSocket 连接成功',
        clientId: socket.id,
        deviceInfo: deviceInfo,
        timestamp: new Date().toISOString()
      })

      // 广播新设备连接通知
      this.broadcast('notification', {
        type: 'device-connected',
        title: '新设备连接',
        message: `${deviceInfo.name} 已连接到系统`,
        icon: '📱',
        device: deviceInfo
      })

      // 广播设备列表更新
      this.broadcastDeviceList()

      // 监听客户端事件
      this.setupSocketListeners(socket)

      // 心跳检测
      const heartbeatInterval = setInterval(() => {
        socket.emit('ping')
      }, 30000)

      // 客户端断开连接
      socket.on('disconnect', () => {
        clearInterval(heartbeatInterval)
        console.log(`❌ 客户端断开连接: ${socket.id}`)
        const device = this.devices.get(socket.id)
        this.clients.delete(socket.id)
        this.devices.delete(socket.id)
        
        // 广播设备断开连接通知
        this.broadcast('notification', {
          type: 'device-disconnected',
          title: '设备已断开',
          message: `${device?.name || 'Unknown Device'} 已离线`,
          icon: '📵',
          device: device
        })
        
        // 广播设备列表更新
        this.broadcastDeviceList()

        if (this.clients.size === 0) {
          console.log('⚠️ 无连接的客户端，停止文件监听')
          this.stopWatcher()
        }
      })

      // 处理心跳响应
      socket.on('pong', () => {
        const device = this.devices.get(socket.id)
        if (device) {
          device.lastActivity = new Date().toISOString()
        }
      })

      // 错误处理
      socket.on('error', (error) => {
        console.error(`⚠️ Socket 错误 [${socket.id}]:`, error)
      })
    })
  }

  /**
   * 设置单个 Socket 的事件监听
   */
  setupSocketListeners(socket) {
    // 客户端请求开始监听
    socket.on('start-watching', (data) => {
      console.log(`📡 客户端 ${socket.id} 请求开始监听`)
      this.startWatcher()
      socket.emit('watching-started', { message: '已开始监听文件变化' })
    })

    // 客户端请求停止监听
    socket.on('stop-watching', (data) => {
      console.log(`📡 客户端 ${socket.id} 请求停止监听`)
      // 检查是否还有其他客户端
      if (this.clients.size <= 1) {
        this.stopWatcher()
        socket.emit('watching-stopped', { message: '已停止监听文件变化' })
      }
    })

    // 客户端刷新请求
    socket.on('refresh-files', (data) => {
      const dirPath = data.path || '/'
      console.log(`🔄 客户端 ${socket.id} 请求刷新: ${dirPath}`)
      
      // 广播刷新事件到所有客户端（包括请求者）
      this.io.emit('files-changed', {
        type: 'refresh',
        path: dirPath,
        timestamp: new Date().toISOString()
      })
    })

    // 获取客户端列表
    socket.on('get-clients', () => {
      const clientCount = this.clients.size
      socket.emit('clients-info', {
        count: clientCount,
        clients: Array.from(this.clients.values())
      })
    })

    // 获取设备列表
    socket.on('get-devices', () => {
      const devices = Array.from(this.devices.values()).map(device => ({
        ...device,
        connectedAt: new Date(device.connectedAt)
      }))
      socket.emit('devices-list', {
        count: devices.length,
        devices: devices,
        timestamp: new Date().toISOString()
      })
    })

    // 修改设备名称
    socket.on('rename-device', (data) => {
      const targetId = String(data?.targetDeviceId || data?.deviceId || socket.id || '').trim()
      const nextName = String(data?.name || '').trim()

      if (!targetId) {
        socket.emit('device-renamed', { success: false, error: '缺少目标设备ID' })
        return
      }

      if (!nextName) {
        socket.emit('device-renamed', { success: false, error: '设备名称不能为空' })
        return
      }

      const device = this.devices.get(targetId)
      if (!device) {
        socket.emit('device-renamed', { success: false, error: '目标设备不存在或已离线' })
        return
      }

      const safeName = nextName.slice(0, 64)
      device.name = safeName
      this.broadcastDeviceList()
      socket.emit('device-renamed', { success: true, id: targetId, name: safeName })
    })

    // 更新设备电量
    socket.on('device-battery', (data) => {
      const device = this.devices.get(socket.id)
      if (!device) return

      const normalized = this.normalizeBatteryState(data)

      device.batterySupported = normalized.batterySupported
      device.batteryLevel = normalized.batteryLevel
      device.batteryCharging = normalized.batteryCharging
      device.batteryUpdatedAt = new Date().toISOString()
      device.lastActivity = new Date().toISOString()

      this.broadcastDeviceList()
    })
  }

  /**
   * 启动文件系统监听
   */
  startWatcher() {
    if (this.watcher) {
      console.log('⚠️ 文件监听已启动，跳过重复启动')
      return
    }

    console.log(`👁️ 启动文件系统监听: ${this.sharedPath}`)
    
    this.watcher = chokidar.watch(this.sharedPath, {
      persistent: true,
      ignored: /(^|[/\\])\.|node_modules/,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 300,
        pollInterval: 100
      }
    })

    // 文件添加
    this.watcher.on('add', (filePath) => {
      this.onFileChanged('add', filePath)
    })

    // 文件修改
    this.watcher.on('change', (filePath) => {
      this.onFileChanged('update', filePath)
    })

    // 文件删除
    this.watcher.on('unlink', (filePath) => {
      this.onFileChanged('delete', filePath)
    })

    // 目录添加
    this.watcher.on('addDir', (dirPath) => {
      this.onFileChanged('add-dir', dirPath)
    })

    // 目录删除
    this.watcher.on('unlinkDir', (dirPath) => {
      this.onFileChanged('delete-dir', dirPath)
    })

    // 监听错误
    this.watcher.on('error', (error) => {
      console.error('❌ 文件监听错误:', error)
    })
  }

  /**
   * 停止文件系统监听
   */
  stopWatcher() {
    if (this.watcher) {
      console.log('🛑 停止文件系统监听')
      this.watcher.close()
      this.watcher = null
    }
  }

  /**
   * 处理文件变化事件 - 防抖处理
   */
  onFileChanged(eventType, filePath) {
    // 计算相对路径
    const relativePath = path.relative(this.sharedPath, filePath)
    
    // 使用防抖以避免连续事件
    const debounceKey = `${eventType}:${relativePath}`
    
    if (this.debounceTimers.has(debounceKey)) {
      clearTimeout(this.debounceTimers.get(debounceKey))
    }

    const timer = setTimeout(() => {
      console.log(`📢 文件变化 [${eventType}]: ${relativePath}`)
      
      const getDirectoryPath = (filePath) => {
        const isDir = eventType === 'add-dir' || eventType === 'delete-dir'
        if (isDir) {
          return '/' + filePath.split(path.sep).filter(s => s).join('/')
        } else {
          return '/' + path.dirname(filePath).split(path.sep).filter(s => s).join('/')
        }
      }

      const directoryPath = getDirectoryPath(relativePath)

      // 广播事件到所有连接的客户端
      this.io.emit('files-changed', {
        type: eventType,
        path: relativePath,
        directory: directoryPath,
        timestamp: new Date().toISOString()
      })

      this.debounceTimers.delete(debounceKey)
    }, 100)

    this.debounceTimers.set(debounceKey, timer)
  }

  /**
   * 获取连接的客户端数量
   */
  getClientCount() {
    return this.clients.size
  }

  /**
   * 广播消息到所有客户端
   */
  broadcast(event, data) {
    this.io.emit(event, {
      ...data,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * 发送文件操作通知
   */
  sendFileNotification(operationType, fileName, operatorDevice) {
    const notificationMap = {
      'upload': {
        title: '📤 文件上传',
        message: `${operatorDevice || '设备'} 上传了 ${fileName}`,
        icon: '📤',
        type: 'file-uploaded'
      },
      'delete': {
        title: '🗑️ 文件删除',
        message: `${operatorDevice || '设备'} 删除了 ${fileName}`,
        icon: '🗑️',
        type: 'file-deleted'
      },
      'modify': {
        title: '✏️ 文件修改',
        message: `${operatorDevice || '设备'} 修改了 ${fileName}`,
        icon: '✏️',
        type: 'file-modified'
      },
      'create': {
        title: '📁 新建文件夹',
        message: `${operatorDevice || '设备'} 创建了文件夹 ${fileName}`,
        icon: '📁',
        type: 'folder-created'
      }
    }

    const notification = notificationMap[operationType] || {
      title: '文件操作',
      message: `发生了 ${operationType} 操作: ${fileName}`,
      icon: '📝',
      type: 'file-operation'
    }

    this.broadcast('notification', {
      ...notification,
      fileName: fileName,
      operationType: operationType,
      operatorDevice: operatorDevice
    })
  }

  /**
   * 广播设备列表更新
   */
  broadcastDeviceList() {
    const devices = Array.from(this.devices.values()).map(device => ({
      ...device,
      connectedAtTime: typeof device.connectedAt === 'string' 
        ? new Date(device.connectedAt).getTime()
        : device.connectedAt.getTime()
    }))
    
    this.io.emit('device-list-updated', {
      devices: devices,
      timestamp: new Date().toISOString()
    })
  }

  /**
   * 归一化电量状态
   */
  normalizeBatteryState(rawState) {
    const payload = rawState && typeof rawState === 'object' ? rawState : {}
    const batterySupported = payload.supported === true

    let batteryLevel = null
    if (batterySupported) {
      const numeric = Number(payload.level)
      if (Number.isFinite(numeric)) {
        batteryLevel = Math.max(0, Math.min(100, Math.round(numeric)))
      }
    }

    const batteryCharging = batterySupported && payload.charging === true

    return {
      batterySupported,
      batteryLevel,
      batteryCharging
    }
  }

  /**
   * 识别设备名称
   */
  getDeviceName(userAgent) {
    if (!userAgent) return '未知设备'

    const ua = userAgent.toLowerCase()
    // 先识别操作系统
    const isIOS = ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')
    const isAndroid = ua.includes('android')
    const isWindows = ua.includes('windows nt') || (ua.includes('windows') && !isIOS)
    const isMacOS = !isIOS && ua.includes('mac os x')
    const isLinux = !isAndroid && ua.includes('linux')

    // 再识别浏览器（注意 Edge/Chrome/Safari 的顺序，避免误判）
    const isEdge = ua.includes('edg/') || ua.includes('edgios') || ua.includes('edga')
    const isFirefox = ua.includes('firefox/')
    const isChrome = !isEdge && (ua.includes('chrome/') || ua.includes('crios'))
    const isSafari = !isChrome && !isEdge && ua.includes('safari/')

    // Windows 设备
    if (isWindows) {
      if (isEdge) return '💻 Windows (Edge)'
      if (isChrome) return '💻 Windows (Chrome)'
      if (isFirefox) return '💻 Windows (Firefox)'
      return '💻 Windows'
    }

    // iOS 设备（iPhone / iPad）
    if (isIOS) {
      if (isEdge) return '📱 iOS (Edge)'
      if (isChrome) return '📱 iOS (Chrome)'
      if (isSafari) return '📱 iOS (Safari)'
      return '📱 iOS'
    }

    // Android 设备
    if (isAndroid) {
      if (isEdge) return '📱 Android (Edge)'
      if (isChrome) return '📱 Android (Chrome)'
      return '📱 Android'
    }

    // macOS 设备
    if (isMacOS) {
      if (isEdge) return '🍎 macOS (Edge)'
      if (isChrome) return '🍎 macOS (Chrome)'
      if (isFirefox) return '🍎 macOS (Firefox)'
      if (isSafari) return '🍎 macOS (Safari)'
      return '🍎 macOS'
    }

    // Linux 设备
    if (isLinux) {
      if (isChrome) return '🐧 Linux (Chrome)'
      if (isFirefox) return '🐧 Linux (Firefox)'
      return '🐧 Linux'
    }

    return '🔧 其他设备'
  }
}

export default WebSocketManager
