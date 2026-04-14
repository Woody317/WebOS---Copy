import axios from 'axios'

// 确定 API 基础 URL
// 智能检测：自动使用当前主机的 API 地址
export function getAPIBase() {
  const isDev = import.meta.env.DEV
  const isFileProtocol = window.location.protocol === 'file:'
  const isElectron = Boolean(window.electron) || /Electron/i.test(window.navigator.userAgent || '')

  if (isDev) {
    // 开发环境：使用当前主机 + 3000 端口
    // 这样手机访问 192.168.1.100:5173 时，会连接 192.168.1.100:3000
    const host = window.location.hostname
    const host_with_port = host === 'localhost' ? 'localhost:3000' : `${host}:3000`
    return `http://${host_with_port}/api`
  }

  // Electron 打包环境：页面通过 file:// 协议加载，需要显式指向本地 HTTP 服务器
  if (isElectron || isFileProtocol) {
    return 'http://localhost:3000/api'
  }

  // 普通生产环境（例如直接由 Node 服务器提供前后端）使用相对路径
  return '/api'
}

const API_BASE = getAPIBase()

console.log('🌐 API Base URL:', API_BASE)

// 获取存储的 token
function getToken() {
  return localStorage.getItem('webos_token')
}

// 设置 token
function setToken(token) {
  if (token) {
    localStorage.setItem('webos_token', token)
  } else {
    localStorage.removeItem('webos_token')
  }
}

// 清除 token
function clearToken() {
  localStorage.removeItem('webos_token')
  localStorage.removeItem('webos_remember_device')
}

// 创建 axios 实例
const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求拦截器 - 添加 token
apiClient.interceptors.request.use(
  config => {
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// 响应拦截器
apiClient.interceptors.response.use(
  response => response,
  error => {
    // 如果是 401 未授权，清除 token 并刷新页面（返回登录）
    if (error.response && error.response.status === 401) {
      console.error('❌ 认证失败，请重新登录')
      clearToken()
      // 触发登出事件
      window.dispatchEvent(new CustomEvent('logout', { detail: '会话已过期' }))
    }
    console.error('API 错误:', error.message)
    throw error
  }
)

/**
 * 认证 API 客户端
 */
export const authAPI = {
  /**
   * 登录
   */
  login(password, deviceName = 'Unknown') {
    return apiClient.post('/auth/login', { password, deviceName })
  },

  /**
   * 验证 token
   */
  verifyToken() {
    return apiClient.post('/auth/verify')
  },

  /**
   * 修改密码
   */
  changePassword(oldPassword, newPassword, confirmPassword) {
    return apiClient.post('/auth/change-password', {
      oldPassword,
      newPassword,
      confirmPassword
    })
  },

  /**
   * 获取登出信息
   */
  logout() {
    return apiClient.post('/auth/logout')
  },

  /**
   * 获取二维码
   */
  getQRCode(baseUrl) {
    return apiClient.get('/auth/qrcode', { params: { baseUrl } })
  }
}

/**
 * 文件 API 客户端
 */
export const fileAPI = {
  /**
   * 列出目录内容
   */
  listDirectory(path = '/') {
    return apiClient.get('/files/list', { params: { path } })
  },

  /**
   * 读取文件内容
   */
  readFile(path) {
    return apiClient.get('/files/read', { params: { path } })
  },

  /**
   * 写入/保存文件
   */
  writeFile(path, content) {
    return apiClient.post('/files/write', { path, content })
  },

  /**
   * 上传文件
   */
  uploadFile(path, file) {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('path', path)
    
    return apiClient.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },

  /**
   * 创建文件夹
   */
  createDirectory(path, name) {
    return apiClient.post('/files/mkdir', { path, name })
  },

  /**
   * 删除文件或文件夹
   */
  deleteItem(path) {
    return apiClient.delete('/files/delete', { data: { path } })
  },

  /**
   * 下载文件 - 返回带token的URL
   */
  downloadFile(path) {
    const token = getToken()
    const url = `${API_BASE}/files/download?path=${encodeURIComponent(path)}`
    // 在URL中添加token参数，以便window.open()可以正确认证
    return token ? `${url}&token=${encodeURIComponent(token)}` : url
  },

  /**
   * 使用axios下载文件（保持Authorization header）
   */
  async downloadFileWithAxios(path) {
    try {
      const response = await apiClient.get('/files/download', {
        params: { path },
        responseType: 'blob'
      })
      
      // 创建下载链接
      const filename = path.split('/').pop() || 'download'
      const url = window.URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      throw new Error(`下载失败: ${error.message}`)
    }
  },

  /**
   * 获取文件/文件夹统计信息
   */
  getStats(path = '/') {
    return apiClient.get('/files/stats', { params: { path } })
  },

  /**
   * 监听文件变化 (Server-Sent Events)
   */
  watchFiles(callback, onError) {
    const token = getToken()
    let url = `${API_BASE}/files/watch`
    
    // 在URL中添加token参数，EventSource无法设置Authorization header
    if (token) {
      url += `?token=${encodeURIComponent(token)}`
    }
    
    const eventSource = new EventSource(url)
    
    eventSource.addEventListener('message', (event) => {
      try {
        const data = JSON.parse(event.data)
        callback(data)
      } catch (error) {
        console.error('解析文件变化消息失败:', error)
      }
    })

    eventSource.addEventListener('error', (error) => {
      console.error('文件监听连接错误:', error)
      if (onError) onError(error)
      eventSource.close()
    })

    // 返回关闭函数
    return () => eventSource.close()
  },

  /**
   * 获取当前桌面壁纸信息
   */
  getWallpaper() {
    return apiClient.get('/files/wallpaper')
  },

  /**
   * 上传并替换桌面壁纸
   */
  uploadWallpaper(file) {
    const formData = new FormData()
    formData.append('wallpaper', file)

    return apiClient.post('/files/wallpaper', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },

  /**
   * 清除桌面壁纸并恢复默认
   */
  clearWallpaper() {
    return apiClient.delete('/files/wallpaper')
  }
}

/**
 * 搜索 API
 */
export const searchAPI = {
  async search(query, limit = 50) {
    const response = await apiClient.get('/search', {
      params: {
        q: String(query || '').trim(),
        limit
      }
    })
    return response
  }
}

/**
 * 服务器信息 API
 */
export const serverAPI = {
  /**
   * 获取服务器信息
   */
  getInfo() {
    return apiClient.get('/server-info')
  }
}

/**
 * 远程控制 API
 */
export const remoteAPI = {
  /**
   * 获取远程控制能力
   */
  getCapabilities() {
    return apiClient.get('/remote/capabilities')
  },

  /**
   * 获取控制中心状态
   */
  getControlCenterState() {
    return apiClient.get('/remote/control-center-state')
  },

  /**
   * 执行远程控制命令
   */
  sendCommand(command, payload = {}) {
    let extraPayload = {}

    if (typeof payload === 'number') {
      extraPayload = { value: payload }
    } else if (payload && typeof payload === 'object') {
      extraPayload = payload
    }

    return apiClient.post('/remote/command', {
      command,
      ...extraPayload
    })
  }
}

// 导出 token 管理函数
export { getToken, setToken, clearToken }

export default {
  fileAPI,
  authAPI,
  serverAPI,
  remoteAPI,
  getToken,
  setToken,
  clearToken,
  client: apiClient
}
