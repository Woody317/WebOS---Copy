import { io } from 'socket.io-client'

let socket = null

/**
 * 初始化 WebSocket 连接
 */
export const initWebSocket = (options = {}) => {
  if (socket) {
    console.log('⚠️ WebSocket 已连接，跳过重复连接')
    return socket
  }

  const apiBase = import.meta.env.DEV 
    ? `http://${window.location.hostname}:3000`
    : window.location.origin

  console.log(`🔌 正在连接 WebSocket: ${apiBase}`)

  socket = io(apiBase, {
    transports: ['websocket', 'polling'],
    withCredentials: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: Infinity,
    ...options
  })

  // 连接成功
  socket.on('connected', (data) => {
    console.log('✅ WebSocket 连接成功:', data)
  })

  // 连接错误
  socket.on('connect_error', (error) => {
    console.error('❌ WebSocket 连接错误:', error)
  })

  // 重新连接
  socket.on('reconnect', (attemptNumber) => {
    console.log(`♻️ WebSocket 重新连接 (尝试 ${attemptNumber})`)
  })

  // 文件变化事件
  socket.on('files-changed', (data) => {
    console.log(`📡 收到文件变化事件:`, {
      type: data.type,
      path: data.path,
      directory: data.directory
    })
    // 通过自定义事件通知所有监听器
    window.dispatchEvent(new CustomEvent('files-changed', { detail: data }))
  })

  // 全局通知事件（设备连接/文件操作等）
  socket.on('notification', (data) => {
    window.dispatchEvent(new CustomEvent('ws-notification', { detail: data }))
  })

  // 设备列表更新
  socket.on('device-list-updated', (data) => {
    window.dispatchEvent(new CustomEvent('device-list-updated', { detail: data }))
  })

  // 监听失败
  socket.on('disconnect', (reason) => {
    console.log(`⚠️ WebSocket 断开连接: ${reason}`)
  })

  return socket
}

/**
 * 获取已初始化的 WebSocket 连接
 */
export const getWebSocket = () => {
  if (!socket) {
    console.warn('⚠️ WebSocket 未初始化，请先调用 initWebSocket()')
    return null
  }
  return socket
}

/**
 * 断开 WebSocket 连接
 */
export const disconnectWebSocket = () => {
  if (socket) {
    console.log('🔌 断开 WebSocket 连接')
    socket.disconnect()
    socket = null
  }
}

/**
 * 发送开始监听请求
 */
export const startWatching = () => {
  if (!socket) {
    console.warn('⚠️ WebSocket 未初始化')
    return
  }
  console.log('📡 发送开始监听请求')
  socket.emit('start-watching')
}

/**
 * 发送停止监听请求
 */
export const stopWatching = () => {
  if (!socket) {
    console.warn('⚠️ WebSocket 未初始化')
    return
  }
  console.log('📡 发送停止监听请求')
  socket.emit('stop-watching')
}

/**
 * 请求刷新文件
 */
export const refreshFiles = (path = '/') => {
  if (!socket) {
    console.warn('⚠️ WebSocket 未初始化')
    return
  }
  console.log(`📡 请求刷新文件: ${path}`)
  socket.emit('refresh-files', { path })
}

/**
 * 获取当前连接的客户端信息
 */
export const getConnectedClients = () => {
  return new Promise((resolve, reject) => {
    if (!socket) {
      reject(new Error('WebSocket 未初始化'))
      return
    }

    socket.emit('get-clients')
    
    socket.once('clients-info', (info) => {
      console.log(`📊 连接的客户端数: ${info.count}`)
      resolve(info)
    })

    // 超时处理
    setTimeout(() => {
      reject(new Error('获取客户端信息超时'))
    }, 5000)
  })
}

/**
 * 监听文件变化事件（返回取消监听函数）
 */
export const onFilesChanged = (callback) => {
  if (typeof callback !== 'function') {
    console.error('❌ 回调必须是一个函数')
    return () => {}
  }

  const listener = (event) => {
    callback(event.detail)
  }

  window.addEventListener('files-changed', listener)

  // 返回取消监听函数
  return () => {
    window.removeEventListener('files-changed', listener)
  }
}

/**
 * 检查 WebSocket 是否已连接
 */
export const isWebSocketConnected = () => {
  return socket && socket.connected
}

export default {
  initWebSocket,
  getWebSocket,
  disconnectWebSocket,
  startWatching,
  stopWatching,
  refreshFiles,
  getConnectedClients,
  onFilesChanged,
  isWebSocketConnected
}
