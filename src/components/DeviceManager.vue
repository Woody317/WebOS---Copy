<template>
  <div class="device-manager">
    <div class="device-header">
      <div class="device-header-main">
        <h2>🌐 设备管理</h2>
        <div class="device-access-meta" v-if="serverInfo">
          <span class="meta-pill">🖥 {{ serverInfo.hostname || 'WebOS Host' }}</span>
          <span class="meta-pill">🔗 {{ accessUrl }}</span>
        </div>
      </div>
      <div class="device-stats">
        <span class="stat">
          <strong>{{ connectedDevices.length }}</strong> 个设备已连接
        </span>
      </div>
    </div>

    <!-- 当前设备 -->
    <div class="current-device section">
      <h3>💻 当前设备</h3>
      <div class="device-card current">
        <div class="device-header-area">
          <span class="device-icon">{{ currentDevice.icon }}</span>
          <div class="device-info">
            <div class="device-name">{{ currentDevice.name }}</div>
            <div class="device-details">
              <span class="device-ip">{{ currentDevice.ip }}</span>
              <span class="device-time">已连接 {{ formatConnectedTime(currentDevice.connectedAt) }}</span>
              <span
                class="device-battery"
                :class="getBatteryClass(currentDevice.raw || currentDevice)"
              >
                {{ formatBatteryText(currentDevice.raw || currentDevice) }}
              </span>
            </div>
          </div>
        </div>
        <div class="device-actions">
          <button class="btn-action" @click="openDeviceDetails(currentDevice.raw)" title="设备详情">
            ⋯
          </button>
          <span class="badge badge-active">✓ 当前设备</span>
        </div>
      </div>
    </div>

    <!-- 其他连接设备 -->
    <div v-if="otherDevices.length > 0" class="other-devices section">
      <h3>📱 其他连接设备</h3>
      <transition-group name="device-list" tag="div" class="device-list">
        <div 
          v-for="device in otherDevices"
          :key="device.id"
          class="device-card device-card-new"
        >
          <div class="device-header-area">
            <span class="device-icon">{{ device.name.split(' ')[0] }}</span>
            <div class="device-info">
              <div class="device-name">{{ device.name }}</div>
              <div class="device-details">
                <span class="device-ip">{{ device.ip }}</span>
                <span class="device-time">已连接 {{ formatConnectedTime(device.connectedAt) }}</span>
                <span class="device-battery" :class="getBatteryClass(device)">
                  {{ formatBatteryText(device) }}
                </span>
              </div>
            </div>
          </div>
          <div class="device-actions">
            <button class="btn-action" @click="openDeviceDetails(device)" title="设备详情">
              ⋯
            </button>
            <button class="btn-action" @click="renameDevice(device.id)" title="重命名">
              ✏️
            </button>
            <span class="device-id">{{ device.id.substring(0, 8) }}</span>
          </div>
        </div>
      </transition-group>
    </div>

    <!-- 无其他设备提示 -->
    <div v-else class="empty-state section">
      <p>📵 当前只有你一个设备连接</p>
      <p class="hint">在其他设备上打开 WebOS Share 即可看到它们出现在这里</p>
    </div>

    <div class="console-hint section">
      <h3>🎮 远程控制</h3>
      <p>设备管理已移除远程控制入口，请在系统控制台中使用远程控制功能。</p>
    </div>

    <!-- 设备信息卡片 -->
    <div class="info-section section">
      <h3>💡 设备信息</h3>
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">设备总数:</span>
          <span class="info-value">{{ connectedDevices.length }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">您的设备ID:</span>
          <code>{{ currentDeviceId }}</code>
          <button class="btn-copy" @click="copyDeviceId" title="复制">📋</button>
        </div>
        <div class="info-item">
          <span class="info-label">实时同步:</span>
          <span class="info-value">
            <span v-if="isWebSocketConnected" class="status-online">● 已连接</span>
            <span v-else class="status-offline">● 已断开</span>
          </span>
        </div>
      </div>
    </div>

    <!-- 管理提示 -->
    <div class="tips-section section">
      <h3>📝 使用提示</h3>
      <div class="tips">
        <div class="tip">
          <strong>💡 实时同步:</strong> 连接的所有设备上的文件更改会实时显示
        </div>
        <div class="tip">
          <strong>💡 安全:</strong> 每个设备有唯一标识符，可以追踪和管理
        </div>
        <div class="tip">
          <strong>💡 离线:</strong> 设备离线后会自动从列表中移除
        </div>
      </div>
    </div>

    <!-- 设备详情弹窗 -->
    <div v-if="showDetails && selectedDevice" class="device-details-modal">
      <div class="device-details-backdrop" @click="closeDeviceDetails"></div>
      <div class="device-details-card">
        <div class="device-details-header">
          <h3>设备详情</h3>
          <button class="btn-close" @click="closeDeviceDetails" title="关闭">✕</button>
        </div>
        <div class="device-details-body">
          <div class="details-row">
            <span class="details-label">设备名称</span>
            <span class="details-value">{{ selectedDevice.name || '-' }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">设备 ID</span>
            <span class="details-value">{{ selectedDevice.id || '-' }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">IP 地址</span>
            <span class="details-value">{{ selectedDevice.ip || '-' }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">系统版本</span>
            <span class="details-value">{{ extractOsVersion(selectedDevice.userAgent) }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">MAC 地址</span>
            <span class="details-value">-</span>
          </div>
          <div class="details-row">
            <span class="details-label">设备电量</span>
            <span class="details-value">{{ formatBatteryText(selectedDevice) }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">电量更新时间</span>
            <span class="details-value">{{ formatDateTime(selectedDevice.batteryUpdatedAt) }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">浏览器 UA</span>
            <span class="details-value ua-text">{{ selectedDevice.userAgent || '-' }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">首次连接时间</span>
            <span class="details-value">{{ formatDateTime(selectedDevice.connectedAt) }}</span>
          </div>
          <div class="details-row">
            <span class="details-label">最近心跳</span>
            <span class="details-value">{{ formatDateTime(selectedDevice.lastActivity) }}</span>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getWebSocket } from '../api/websocket.js'
import { notifyInfo } from '../api/notification.js'
import { serverAPI } from '../api/client.js'

export default {
  name: 'DeviceManager',
  setup() {
    const connectedDevices = ref([])
    const currentDeviceId = ref('')
    const selectedDevice = ref(null)
    const showDetails = ref(false)
    const serverInfo = ref(null)
    let refreshInterval = null
    let handleDeviceListUpdate = null
    let wsConnectedHandler = null
    let pendingSocketConnectHandler = null
    let socketRef = null
    let socketDevicesListHandler = null
    let socketConnectHandler = null
    let socketServerConnectedHandler = null

    const normalizeHost = (host) => String(host || '').trim().toLowerCase()

    const isInvalidOrLoopbackHost = (host) => {
      const normalized = normalizeHost(host)
      return !normalized || normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1' || normalized === '0.0.0.0'
    }

    const normalizeIp = (ip) => String(ip || '').replace(/^::ffff:/i, '') || '-'

    const normalizeBatteryLevel = (value) => {
      const numeric = Number(value)
      if (!Number.isFinite(numeric)) return null
      return Math.max(0, Math.min(100, Math.round(numeric)))
    }

    const formatBatteryText = (device) => {
      if (!device || device.batterySupported !== true) return '电量未知'

      const level = normalizeBatteryLevel(device.batteryLevel)
      const charging = device.batteryCharging === true

      if (level === null) {
        return charging ? '⚡ 充电中' : '电量 --'
      }

      return charging ? `⚡ ${level}%` : `${level}%`
    }

    const getBatteryClass = (device) => {
      if (!device || device.batterySupported !== true) return 'is-unknown'

      const level = normalizeBatteryLevel(device.batteryLevel)
      if (device.batteryCharging === true) return 'is-charging'
      if (level === null) return 'is-unknown'
      if (level <= 20) return 'is-low'
      if (level <= 50) return 'is-medium'
      return 'is-high'
    }

    const normalizeDeviceList = (devices) => {
      if (!Array.isArray(devices)) return []

      const byId = new Map()

      devices.forEach((device) => {
        const id = String(device?.id || '').trim()
        if (!id) return

        byId.set(id, {
          ...device,
          id,
          name: String(device?.name || '未知设备'),
          ip: normalizeIp(device?.ip),
          connectedAt: device?.connectedAt || null,
          lastActivity: device?.lastActivity || null,
          batterySupported: device?.batterySupported === true,
          batteryLevel: normalizeBatteryLevel(device?.batteryLevel),
          batteryCharging: device?.batteryCharging === true,
          batteryUpdatedAt: device?.batteryUpdatedAt || null
        })
      })

      return Array.from(byId.values()).sort((a, b) => {
        const aTime = Number(a?.connectedAtTime || new Date(a?.connectedAt || 0).getTime() || 0)
        const bTime = Number(b?.connectedAtTime || new Date(b?.connectedAt || 0).getTime() || 0)
        return bTime - aTime
      })
    }

    const applyDeviceList = (devices, source = 'unknown') => {
      const newDevices = normalizeDeviceList(devices)

      const oldDeviceIds = new Set(connectedDevices.value.map((d) => d.id))
      const newDeviceIds = new Set(newDevices.map((d) => d.id))

      const addedDevices = newDevices.filter((d) => !oldDeviceIds.has(d.id))
      const removedDevices = connectedDevices.value.filter((d) => !newDeviceIds.has(d.id))

      if (addedDevices.length > 0) {
        console.log(`✨ [${source}] 有 ${addedDevices.length} 个新设备加入:`, addedDevices)
      }
      if (removedDevices.length > 0) {
        console.log(`🔌 [${source}] 有 ${removedDevices.length} 个设备断开连接:`, removedDevices)
      }

      connectedDevices.value = newDevices

      if (socketRef?.id) {
        currentDeviceId.value = socketRef.id
      }
    }

    const accessUrl = computed(() => {
      const currentHost = window.location.hostname
      const host = isInvalidOrLoopbackHost(currentHost)
        ? String(serverInfo.value?.ip || import.meta.env.VITE_PREFERRED_LAN_IP || 'localhost').trim()
        : currentHost
      const port = Number(serverInfo.value?.port || 3000)
      return `http://${host}:${port}`
    })

    const currentDevice = computed(() => {
      if (connectedDevices.value.length === 0) {
        return {
          name: '📱 当前设备',
          ip: 'localhost',
          connectedAt: new Date(),
          icon: '📱',
          status: 'online',
          raw: null
        }
      }

      // 优先按当前 socket.id 匹配本设备
      const current = connectedDevices.value.find(d => d.id === currentDeviceId.value) || connectedDevices.value[0]

      return {
        name: current.name || '📱 当前设备',
        ip: normalizeIp(current.ip || 'localhost'),
        connectedAt: current.connectedAt || new Date(),
        icon: current.name ? current.name.charAt(0) : '📱',
        status: 'online',
        raw: current
      }
    })

    const otherDevices = computed(() => {
      if (!connectedDevices.value.length) return []
      return connectedDevices.value.filter(d => d.id !== currentDeviceId.value)
    })

    const isWebSocketConnected = computed(() => {
      const socket = getWebSocket()
      return socket && socket.connected
    })

    /**
     * 格式化连接时间显示
     */
    const formatConnectedTime = (connectedAt) => {
      const date = typeof connectedAt === 'string' ? new Date(connectedAt) : connectedAt
      const now = new Date()
      const diff = Math.floor((now - date) / 1000) // 秒数

      if (diff < 60) return '少于1分钟'
      if (diff < 3600) return `${Math.floor(diff / 60)}分钟`
      if (diff < 86400) return `${Math.floor(diff / 3600)}小时`
      return `${Math.floor(diff / 86400)}天`
    }

    /**
     * 复制设备ID
     */
    const copyDeviceId = () => {
      if (currentDeviceId.value) {
        navigator.clipboard.writeText(currentDeviceId.value).then(() => {
          notifyInfo('已复制', '设备ID已复制到剪贴板')
        }).catch(() => {
          alert('复制失败，请手动复制：' + currentDeviceId.value)
        })
      }
    }

    /**
     * 打开设备详情
     */
    const openDeviceDetails = (device) => {
      if (!device) return
      selectedDevice.value = device
      showDetails.value = true
    }

    const closeDeviceDetails = () => {
      showDetails.value = false
      selectedDevice.value = null
    }

    /**
     * 提取系统版本信息（从 UA 中尽力解析）
     */
    const extractOsVersion = (ua) => {
      if (!ua) return '-'
      try {
        // Windows: UA 在 Windows 10 和 11 上都报告 Windows NT 10.0，无法可靠区分
        const winMatch = ua.match(/Windows NT ([0-9.]+)/)
        if (winMatch) return 'Windows'

        // Android 13; Pixel
        const androidMatch = ua.match(/Android ([0-9.]+)/)
        if (androidMatch) return `Android ${androidMatch[1]}`

        // iOS: 尽量从多种形式中提取，例如 "CPU iPhone OS 16_3_1 like Mac OS X"、"iOS 16_3_1"
        const iosMatch =
          ua.match(/OS ([0-9_]+) like Mac OS X/) ||
          ua.match(/CPU (?:iPhone )?OS ([0-9_]+)/) ||
          ua.match(/iOS ([0-9_]+)/)
        if (iosMatch) return `iOS ${iosMatch[1].replace(/_/g, '.')}`

        // Mac OS X 10_15_7
        const macMatch = ua.match(/Mac OS X ([0-9_]+)/)
        if (macMatch) return `macOS ${macMatch[1].replace(/_/g, '.')}`

        return '-'
      } catch (e) {
        return '-'
      }
    }

    const formatDateTime = (value) => {
      if (!value) return '-'
      const date = typeof value === 'string' ? new Date(value) : value
      if (Number.isNaN(date.getTime())) return '-'
      return date.toLocaleString()
    }

    /**
     * 重命名设备
     */
    const renameDevice = (deviceId) => {
      const device = connectedDevices.value.find(d => d.id === deviceId)
      const newName = prompt(`请输入新的设备名称（当前：${device?.name || '未知'})：`)
      if (newName && newName.trim()) {
        const socket = getWebSocket()
        if (socket && socket.connected) {
          socket.emit('rename-device', { targetDeviceId: deviceId, name: newName.trim() })
          notifyInfo('设备已重命名', newName.trim())
        }
      }
    }

    /**
     * 刷新设备列表
     */
    const refreshDeviceList = () => {
      const socket = getWebSocket()
      if (socket && socket.connected) {
        socket.emit('get-devices')
      }
    }

    const setupSocketListeners = (socket) => {
      if (!socket) return

      if (handleDeviceListUpdate) {
        window.removeEventListener('device-list-updated', handleDeviceListUpdate)
      }

      if (socketRef) {
        if (socketDevicesListHandler) {
          socketRef.off('devices-list', socketDevicesListHandler)
        }
        if (socketConnectHandler) {
          socketRef.off('connect', socketConnectHandler)
        }
        if (socketServerConnectedHandler) {
          socketRef.off('connected', socketServerConnectedHandler)
        }
      }

      socketRef = socket

      currentDeviceId.value = socket.id || currentDeviceId.value
      console.log(`📱 当前设备ID: ${currentDeviceId.value}`)

      // 获取初始设备列表
      refreshDeviceList()

      // 监听设备列表更新 - 通过全局 CustomEvent（由 websocket.js 统一转发）
      handleDeviceListUpdate = (event) => {
        applyDeviceList(event?.detail?.devices, 'window-event')
      }

      window.addEventListener('device-list-updated', handleDeviceListUpdate)

      socketDevicesListHandler = (data) => {
        applyDeviceList(data?.devices, 'socket-devices-list')
      }

      socketConnectHandler = () => {
        currentDeviceId.value = socket.id || ''
        console.log(`♻️ Socket 重连成功，当前设备ID更新为: ${currentDeviceId.value}`)
        refreshDeviceList()
      }

      socketServerConnectedHandler = () => {
        if (socket.id && currentDeviceId.value !== socket.id) {
          currentDeviceId.value = socket.id
        }
      }

      socket.on('devices-list', socketDevicesListHandler)
      socket.on('connect', socketConnectHandler)
      socket.on('connected', socketServerConnectedHandler)

      // 定期刷新设备列表（5秒一次）
      if (refreshInterval) {
        clearInterval(refreshInterval)
      }

      refreshInterval = setInterval(() => {
        refreshDeviceList()
      }, 5000)
    }

    onMounted(() => {
      console.log('🌐 设备管理器已挂载')

      const loadServerInfo = async () => {
        try {
          if (window.electron) {
            serverInfo.value = await window.electron.getServerInfo()
          } else {
            const res = await serverAPI.getInfo()
            serverInfo.value = res.data
          }
        } catch (error) {
          console.warn('获取服务器信息失败:', error.message)
        }
      }

      loadServerInfo()

      const socket = getWebSocket()
      if (socket && socket.connected) {
        setupSocketListeners(socket)
      } else {
        if (socket) {
          socketRef = socketRef || socket
          pendingSocketConnectHandler = () => {
            if (socket.connected) {
              setupSocketListeners(socket)
            }
          }
          socket.once('connect', pendingSocketConnectHandler)
        }

        // 如果此时 WebSocket 还未建立，等待全局 ws-connected 事件
        wsConnectedHandler = () => {
          const ws = getWebSocket()
          if (ws && ws.connected) {
            setupSocketListeners(ws)
          }
          if (wsConnectedHandler) {
            window.removeEventListener('ws-connected', wsConnectedHandler)
            wsConnectedHandler = null
          }
        }
        window.addEventListener('ws-connected', wsConnectedHandler)
      }
    })

    onUnmounted(() => {
      console.log('🌐 设备管理器已卸载')
      if (refreshInterval) {
        clearInterval(refreshInterval)
        refreshInterval = null
      }
      if (handleDeviceListUpdate) {
        window.removeEventListener('device-list-updated', handleDeviceListUpdate)
        handleDeviceListUpdate = null
      }
      if (wsConnectedHandler) {
        window.removeEventListener('ws-connected', wsConnectedHandler)
        wsConnectedHandler = null
      }

      if (socketRef && pendingSocketConnectHandler) {
        socketRef.off('connect', pendingSocketConnectHandler)
      }
      pendingSocketConnectHandler = null

      if (socketRef) {
        if (socketDevicesListHandler) {
          socketRef.off('devices-list', socketDevicesListHandler)
          socketDevicesListHandler = null
        }
        if (socketConnectHandler) {
          socketRef.off('connect', socketConnectHandler)
          socketConnectHandler = null
        }
        if (socketServerConnectedHandler) {
          socketRef.off('connected', socketServerConnectedHandler)
          socketServerConnectedHandler = null
        }
      }
      socketRef = null
    })

    return {
      connectedDevices,
      currentDevice,
      otherDevices,
      currentDeviceId,
      selectedDevice,
      showDetails,
      serverInfo,
      accessUrl,
      isWebSocketConnected,
      formatConnectedTime,
      formatDateTime,
      extractOsVersion,
      copyDeviceId,
      formatBatteryText,
      getBatteryClass,
      renameDevice,
      refreshDeviceList,
      openDeviceDetails,
      closeDeviceDetails
    }
  }
}
</script>

<style scoped>
.device-manager {
  height: 100%;
  overflow-y: auto;
  background: var(--bg-primary);
  padding: 24px;
}

.device-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
  padding: 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(102, 126, 234, 0.3);
}

.device-header h2 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
}

.device-header-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.device-access-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.meta-pill {
  max-width: 100%;
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-stats {
  display: flex;
  gap: 20px;
}

.stat {
  font-size: 14px;
  opacity: 0.95;
  background: rgba(255, 255, 255, 0.15);
  padding: 8px 16px;
  border-radius: 20px;
  backdrop-filter: blur(10px);
}

.stat strong {
  font-size: 20px;
  font-weight: 700;
  display: block;
}

.section {
  margin-bottom: 28px;
}

.console-hint {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 16px 18px;
  border: 1px solid var(--border-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.console-hint p {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.65;
}

.section h3 {
  margin: 0 0 16px 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
}

.device-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: var(--bg-secondary);
  border-radius: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--border-color);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.device-card:hover {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
  border-color: #667eea;
}

.device-card.current {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.08) 0%, rgba(118, 75, 162, 0.04) 100%);
  border: 2px solid #667eea;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.2);
}

.device-card.current:hover {
  box-shadow: 0 8px 32px rgba(102, 126, 234, 0.3);
}

.device-header-area {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: 1;
  min-width: 0;
}

.device-icon {
  font-size: 32px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: white;
}

.device-info {
  flex: 1;
  min-width: 0;
}

.device-name {
  font-weight: 600;
  font-size: 15px;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.device-details {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-secondary);
  flex-wrap: wrap;
}

.device-ip {
  background-color: var(--bg-tertiary);
  padding: 4px 10px;
  border-radius: 6px;
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 11px;
  color: var(--text-primary);
}

.device-time {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.device-battery {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid rgba(148, 163, 184, 0.45);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
}

.device-battery.is-high {
  border-color: rgba(16, 185, 129, 0.5);
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
}

.device-battery.is-medium {
  border-color: rgba(59, 130, 246, 0.48);
  background: rgba(59, 130, 246, 0.12);
  color: #1d4ed8;
}

.device-battery.is-low {
  border-color: rgba(239, 68, 68, 0.52);
  background: rgba(239, 68, 68, 0.12);
  color: #b91c1c;
}

.device-battery.is-charging {
  border-color: rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
}

.device-battery.is-unknown {
  border-color: rgba(148, 163, 184, 0.45);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-secondary);
}

.device-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: 16px;
}

.btn-action {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  padding: 8px 12px;
  border-radius: 8px;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-action:hover {
  background-color: rgba(102, 126, 234, 0.1);
  transform: scale(1.1);
}

.device-id {
  font-size: 11px;
  color: var(--text-tertiary);
  font-family: 'Monaco', 'Courier New', monospace;
  background-color: var(--bg-tertiary);
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
}

.badge {
  display: inline-block;
  padding: 6px 14px;
  border-radius: 16px;
  font-size: 12px;
  font-weight: 600;
}

.badge-active {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
}

/* 设备详情弹窗 */
.device-details-modal {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100000;
}

.device-details-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
}

.device-details-card {
  position: relative;
  background: var(--bg-secondary);
  border-radius: 12px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
  padding: 20px 22px;
  width: 420px;
  max-width: calc(100% - 40px);
  z-index: 1;
}

.device-details-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.device-details-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.btn-close {
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 18px;
  padding: 4px 8px;
  border-radius: 6px;
}

.btn-close:hover {
  background-color: rgba(0, 0, 0, 0.06);
}

.device-details-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.details-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

.details-label {
  color: var(--text-tertiary);
}

.details-value {
  color: var(--text-primary);
  text-align: right;
  word-break: break-all;
}

.ua-text {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 11px;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  background: var(--bg-secondary);
  border-radius: 12px;
  border: 2px dashed var(--border-color);
  color: var(--text-tertiary);
}

.empty-state p {
  margin: 10px 0;
  font-size: 15px;
}

.empty-state .hint {
  font-size: 13px;
  color: var(--text-tertiary);
}

.info-section {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 20px;
  border: 1px solid var(--border-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.info-section h3 {
  margin-top: 0;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: var(--bg-tertiary);
  border-radius: 8px;
  border: 1px solid var(--border-color);
  transition: all 0.2s ease;
}

.info-item:hover {
  border-color: var(--border-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.info-label {
  font-weight: 600;
  color: var(--text-secondary);
  min-width: 100px;
  font-size: 13px;
}

.info-value {
  flex: 1;
  color: var(--text-primary);
  font-size: 14px;
  font-weight: 500;
}

code {
  background-color: var(--bg-tertiary);
  padding: 3px 8px;
  border-radius: 4px;
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 12px;
  color: var(--text-primary);
}

.btn-copy {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  padding: 4px 8px;
  opacity: 0.6;
  transition: all 0.2s ease;
}

.btn-copy:hover {
  opacity: 1;
  transform: scale(1.1);
}

.status-online {
  color: #10b981;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 4px;
}

.status-online::before {
  content: '';
  width: 8px;
  height: 8px;
  background: #10b981;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}

.status-offline {
  color: #ef4444;
  font-weight: 700;
}

.tips-section {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 20px;
  border: 1px solid var(--border-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.tips {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip {
  padding: 14px;
  background: rgba(102, 126, 234, 0.1);
  border-left: 4px solid #667eea;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.6;
  color: #1e3a8a;
}

.tip strong {
  color: #1e40af;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .device-manager {
    padding: 16px;
  }

  .device-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    padding: 16px;
  }

  .meta-pill {
    max-width: calc(100vw - 96px);
  }

  .device-stats {
    width: 100%;
    overflow-x: auto;
  }

  .device-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .device-actions {
    margin-left: 0;
    width: 100%;
    justify-content: space-between;
    margin-top: 12px;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }

  .remote-buttons {
    grid-template-columns: 1fr;
  }
}

/* 设备列表过渡动画 */
.device-list-enter-active,
.device-list-leave-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}

.device-list-enter-from {
  opacity: 0;
  transform: translateY(-20px) scale(0.95);
}

.device-list-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.95);
}

.device-list-move {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.device-card-new {
  animation: deviceCardPop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes deviceCardPop {
  0% {
    opacity: 0;
    transform: scale(0.9) translateY(-10px);
  }
  50% {
    opacity: 1;
    transform: scale(1.02);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* 亮色模式下的样式 */
:root {
  .device-card-new {
    background: linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(118, 75, 162, 0.02) 100%);
  }
}
</style>
