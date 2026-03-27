<template>
  <div class="device-manager">
    <div class="device-header">
      <h2>🌐 设备管理</h2>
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
            </div>
          </div>
        </div>
        <div class="device-actions">
          <span class="badge badge-active">✓ 当前设备</span>
        </div>
      </div>
    </div>

    <!-- 其他连接设备 -->
    <div v-if="otherDevices.length > 0" class="other-devices section">
      <h3>📱 其他连接设备</h3>
      <div class="device-list">
        <div 
          v-for="device in otherDevices"
          :key="device.id"
          class="device-card"
        >
          <div class="device-header-area">
            <span class="device-icon">{{ device.name.split(' ')[0] }}</span>
            <div class="device-info">
              <div class="device-name">{{ device.name }}</div>
              <div class="device-details">
                <span class="device-ip">{{ device.ip }}</span>
                <span class="device-time">已连接 {{ formatConnectedTime(device.connectedAt) }}</span>
              </div>
            </div>
          </div>
          <div class="device-actions">
            <button class="btn-action" @click="renameDevice(device.id)" title="重命名">
              ✏️
            </button>
            <span class="device-id">{{ device.id.substring(0, 8) }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 无其他设备提示 -->
    <div v-else class="empty-state section">
      <p>📵 当前只有你一个设备连接</p>
      <p class="hint">在其他设备上打开 WebOS Share 即可看到它们出现在这里</p>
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
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getWebSocket, onFilesChanged } from '../api/websocket.js'
import { notifyInfo } from '../api/notification.js'

export default {
  name: 'DeviceManager',
  setup() {
    const connectedDevices = ref([])
    const currentDeviceId = ref('')
    let unsubscribeDeviceList = null

    const currentDevice = computed(() => {
      if (connectedDevices.value.length === 0) {
        return {
          name: '📱 当前设备',
          ip: '-',
          connectedAt: new Date(),
          icon: '📱'
        }
      }
      const current = connectedDevices.value[0]
      return {
        name: current.name || '📱 当前设备',
        ip: current.ip || 'localhost',
        connectedAt: current.connectedAt || new Date(),
        icon: current.name.split(' ')[0]
      }
    })

    const otherDevices = computed(() => {
      return connectedDevices.value.slice(1)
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
     * 重命名设备
     */
    const renameDevice = (deviceId) => {
      const newName = prompt('请输入新的设备名称：')
      if (newName) {
        const socket = getWebSocket()
        if (socket) {
          socket.emit('rename-device', { name: newName })
          notifyInfo('设备已重命名', newName)
        }
      }
    }

    /**
     * 刷新设备列表
     */
    const refreshDeviceList = () => {
      const socket = getWebSocket()
      if (socket) {
        socket.emit('get-devices')
      }
    }

    onMounted(() => {
      console.log('🌐 设备管理器已挂载')

      const socket = getWebSocket()
      if (socket) {
        currentDeviceId.value = socket.id

        // 获取初始设备列表
        refreshDeviceList()

        // 监听设备列表更新事件
        socket.on('device-list-updated', (data) => {
          console.log('📋 收到设备列表更新:', data)
          connectedDevices.value = data.devices || []
        })

        // 监听设备列表返回事件
        socket.on('devices-list', (data) => {
          console.log('📋 收到设备列表:', data)
          connectedDevices.value = data.devices || []
        })

        // 定期刷新设备列表
        const refreshInterval = setInterval(() => {
          refreshDeviceList()
        }, 5000)

        // 保存 interval ID 以便后续清理
        onMounted(() => {
          return () => clearInterval(refreshInterval)
        })
      }
    })

    onUnmounted(() => {
      console.log('🌐 设备管理器已卸载')
    })

    return {
      connectedDevices,
      currentDevice,
      otherDevices,
      currentDeviceId,
      isWebSocketConnected,
      formatConnectedTime,
      copyDeviceId,
      renameDevice,
      refreshDeviceList
    }
  }
}
</script>

<style scoped>
.device-manager {
  height: 100%;
  overflow-y: auto;
  background-color: #fafafa;
  padding: 20px;
}

.device-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 16px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.device-header h2 {
  margin: 0;
  font-size: 24px;
}

.device-stats {
  display: flex;
  gap: 16px;
}

.stat {
  font-size: 14px;
  opacity: 0.9;
}

.stat strong {
  font-size: 18px;
  font-weight: 600;
}

.section {
  margin-bottom: 24px;
}

.section h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
  color: #667eea;
  border-bottom: 2px solid #e8eaf6;
  padding-bottom: 8px;
}

.device-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: white;
  border-radius: 8px;
  margin-bottom: 12px;
  border: 1px solid #e0e0e0;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.device-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.device-card.current {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.05) 100%);
  border: 2px solid #667eea;
}

.device-header-area {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.device-icon {
  font-size: 24px;
  flex-shrink: 0;
}

.device-info {
  flex: 1;
  min-width: 0;
}

.device-name {
  font-weight: 600;
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
}

.device-details {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}

.device-ip {
  background-color: #f5f5f5;
  padding: 2px 8px;
  border-radius: 3px;
  font-family: monospace;
}

.device-time {
  flex-shrink: 0;
}

.device-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-action {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.btn-action:hover {
  background-color: rgba(102, 126, 234, 0.1);
}

.device-id {
  font-size: 11px;
  color: #ccc;
  font-family: monospace;
  background-color: #f5f5f5;
  padding: 2px 6px;
  border-radius: 3px;
}

.badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
}

.badge-active {
  background-color: #22c55e;
  color: white;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  background: white;
  border-radius: 8px;
  border: 2px dashed #ddd;
  color: #999;
}

.empty-state p {
  margin: 8px 0;
  font-size: 14px;
}

.empty-state .hint {
  font-size: 12px;
  color: #bbb;
}

.info-section {
  background: white;
  border-radius: 8px;
  padding: 16px;
  border: 1px solid #e0e0e0;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background-color: #f9f9f9;
  border-radius: 4px;
}

.info-label {
  font-weight: 600;
  color: #666;
  min-width: 80px;
}

.info-value {
  flex: 1;
  color: #333;
  font-size: 13px;
}

code {
  background-color: #fff3cd;
  padding: 2px 6px;
  border-radius: 3px;
  font-family: monospace;
  font-size: 12px;
  color: #856404;
}

.btn-copy {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  padding: 0 4px;
  opacity: 0.6;
  transition: opacity 0.2s ease;
}

.btn-copy:hover {
  opacity: 1;
}

.status-online {
  color: #22c55e;
  font-weight: 600;
}

.status-offline {
  color: #ef4444;
  font-weight: 600;
}

.tips-section {
  background: white;
  border-radius: 8px;
  padding: 16px;
  border: 1px solid #e0e0e0;
}

.tips {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip {
  padding: 12px;
  background-color: #f0f7ff;
  border-left: 3px solid #667eea;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.6;
}

.tip strong {
  color: #667eea;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .device-manager {
    padding: 12px;
  }

  .device-header {
    flex-direction: column;
    gap: 12px;
    text-align: center;
  }

  .device-header h2 {
    font-size: 20px;
  }

  .device-card {
    flex-direction: column;
    align-items: flex-start;
  }

  .device-header-area {
    width: 100%;
  }

  .device-actions {
    width: 100%;
    margin-top: 12px;
    justify-content: flex-end;
  }

  .info-grid {
    grid-template-columns: 1fr;
  }
}
</style>
