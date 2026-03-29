import { io } from 'socket.io-client'
import { notificationController } from './notificationController'

let socket = null

// 检测是否为 iOS Safari（包括 iPhone/iPad 上的原生 Safari）
const isIOSSafari = (() => {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const isIOS = /iPhone|iPad|iPod/i.test(ua)
  const isSafari = /Safari/i.test(ua) && !/Chrome|CriOS|EdgiOS|FxiOS/i.test(ua)
  return isIOS && isSafari
})()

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

  // 针对 iOS Safari 做特殊处理：优先使用 polling，避免部分环境下 WebSocket 被系统/网络策略拦截
  const baseOptions = {
    withCredentials: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: Infinity
  }

  const safariOptions = isIOSSafari
    ? {
        // 只使用轮询，兼容性更好
        transports: ['polling'],
        forceNew: true
      }
    : {
        transports: ['websocket', 'polling']
      }

  console.log('📡 WebSocket 客户端选项:', {
    isIOSSafari,
    transports: safariOptions.transports
  })

  socket = io(apiBase, {
    ...baseOptions,
    ...safariOptions,
    ...options
  })

  // 连接成功
  socket.on('connected', (data) => {
    console.log('✅ WebSocket 连接成功:', data)
    // 通知前端其他模块 WebSocket 已就绪
    try {
      window.dispatchEvent(new CustomEvent('ws-connected', { detail: data }))
    } catch (e) {
      // 在非浏览器环境中忽略
    }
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
  // 先移除旧的监听器，避免重复
  socket.off('files-changed')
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
  // 先移除旧的监听器，避免重复
  socket.off('notification')
  socket.on('notification', (data) => {
    console.log(`🔔 收到通知事件:`, {
      type: data.type,
      title: data.title,
      message: data.message
    })
    // 通过通知控制器发送 - 唯一真实源头
    notificationController.show({
      title: data.title || '通知',
      message: data.message || '',
      type: mapNotificationType(data.type),
      duration: 4500,
      autoClose: true,
      closable: true
    })
  })

  // 设备列表更新
  // 先移除旧的监听器，避免重复
  socket.off('device-list-updated')
  socket.on('device-list-updated', (data) => {
    console.log(`📋 收到设备列表更新事件:`, {
      count: data.devices?.length,
      devices: data.devices?.map(d => d.name)
    })
    // 只通过 window.dispatchEvent 转发，避免重复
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
 * 将通知类型映射到 UI 类型
 */
const mapNotificationType = (notificationType) => {
  const typeMap = {
    'device-connected': 'success',
    'device-disconnected': 'warning',
    'file-uploaded': 'success',
    'file-deleted': 'warning',
    'file-modified': 'info',
    'folder-created': 'info',
    'file-operation': 'info'
  }
  return typeMap[notificationType] || 'info'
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
