<template>
  <div>
    <!-- 模态框背景 -->
    <transition name="fade">
      <div 
        v-if="isOpen" 
        class="modal-overlay"
        @click.self="close"
      />
    </transition>

    <!-- 模态框内容 -->
    <transition name="slide-up">
      <div v-if="isOpen" class="modal-content">
        <div class="modal-header">
          <div class="modal-title-area">
            <span class="device-icon">{{ deviceData.icon }}</span>
            <div>
              <h2 class="modal-title">{{ deviceData.name }}</h2>
              <p class="device-id-small">{{ deviceData.id }}</p>
            </div>
          </div>
          <button class="btn-close" @click="close" title="关闭">✕</button>
        </div>

        <div class="modal-body">
          <!-- 连接信息卡片 -->
          <div class="info-card">
            <h3 class="card-title">🌐 连接信息</h3>
            <div class="info-row">
              <span class="info-label">IP 地址:</span>
              <span class="info-value mono">{{ deviceData.ip }}</span>
              <button class="btn-copy" @click="copyToClipboard(deviceData.ip)" title="复制">📋</button>
            </div>
            <div class="info-row">
              <span class="info-label">连接方式:</span>
              <span class="info-value">{{ deviceData.connectionMethod }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">已连接:</span>
              <span class="info-value">{{ formatConnectedTime(deviceData.connectedAt) }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">最后活动:</span>
              <span class="info-value">{{ formatLastActivity(deviceData.lastActivity) }}</span>
            </div>
          </div>

          <!-- 浏览器信息卡片 -->
          <div class="info-card">
            <h3 class="card-title">🌍 浏览器信息</h3>
            <div class="info-row">
              <span class="info-label">浏览器:</span>
              <span class="info-value">{{ deviceData.browser.name }} {{ deviceData.browser.version }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">浏览器引擎:</span>
              <span class="info-value">{{ deviceData.browser.engine }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">用户代理:</span>
              <code class="user-agent">{{ deviceData.userAgent }}</code>
            </div>
          </div>

          <!-- 系统信息卡片 -->
          <div class="info-card">
            <h3 class="card-title">💻 系统信息</h3>
            <div class="info-row">
              <span class="info-label">操作系统:</span>
              <span class="info-value">{{ deviceData.os.name }} {{ deviceData.os.version }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">架构:</span>
              <span class="info-value">{{ deviceData.os.arch }}</span>
            </div>
          </div>

          <!-- 设备状态 -->
          <div class="info-card status-card">
            <h3 class="card-title">📊 设备状态</h3>
            <div class="status-grid">
              <div class="status-item">
                <div class="status-indicator online"></div>
                <span>在线</span>
              </div>
              <div class="status-item">
                <span class="signal-icon">📶</span>
                <span>信号良好</span>
              </div>
            </div>
          </div>

          <!-- 设备操作 -->
          <div class="actions-section">
            <button class="btn-primary" @click="renameDevice" title="重命名此设备">
              ✏️ 重命名设备
            </button>
            <button class="btn-secondary" @click="copyDeviceInfo" title="复制设备信息">
              📋 复制信息
            </button>
            <button class="btn-danger" @click="disconnectDevice" title="断开此设备连接">
              🔌 断开连接
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script>
import { ref, computed } from 'vue'
import { notifyInfo, notifySuccess, notifyError } from '../api/notification.js'

export default {
  name: 'DeviceDetailsModal',
  props: {
    device: {
      type: Object,
      default: null
    }
  },
  emits: ['close', 'rename', 'disconnect'],
  setup(props, { emit }) {
    const isOpen = ref(false)

    const deviceData = computed(() => {
      if (!props.device) {
        return {
          name: '未知设备',
          id: '-',
          icon: '📱',
          ip: '-',
          connectionMethod: '未知',
          connectedAt: new Date(),
          lastActivity: new Date(),
          browser: { name: '-', version: '-', engine: '-' },
          os: { name: '-', version: '-', arch: '-' },
          userAgent: '-'
        }
      }

      // 从 device 对象提取浏览器和系统信息
      const browser = props.device.browser || {}
      const os = props.device.os || {}

      return {
        name: props.device.name || '未知设备',
        id: props.device.id || '-',
        icon: (props.device.name || '').split(' ')[0] || '📱',
        ip: props.device.ip || 'localhost',
        connectionMethod: props.device.connectionMethod || '直连',
        connectedAt: props.device.connectedAt || new Date(),
        lastActivity: props.device.lastActivity || new Date(),
        browser: {
          name: browser.name || '未知浏览器',
          version: browser.version || '-',
          engine: browser.engine || '-'
        },
        os: {
          name: os.name || '未知系统',
          version: os.version || '-',
          arch: os.arch || '-'
        },
        userAgent: props.device.userAgent || '-'
      }
    })

    /**
     * 打开模态框
     */
    const open = () => {
      isOpen.value = true
      document.body.style.overflow = 'hidden'
    }

    /**
     * 关闭模态框
     */
    const close = () => {
      isOpen.value = false
      document.body.style.overflow = 'auto'
      emit('close')
    }

    /**
     * 格式化连接时间
     */
    const formatConnectedTime = (connectedAt) => {
      const date = typeof connectedAt === 'string' ? new Date(connectedAt) : connectedAt
      const now = new Date()
      const diff = Math.floor((now - date) / 1000)

      if (diff < 60) return '少于1分钟'
      if (diff < 3600) return `${Math.floor(diff / 60)}分钟`
      if (diff < 86400) return `${Math.floor(diff / 3600)}小时`
      if (diff < 604800) return `${Math.floor(diff / 86400)}天`
      return `${Math.floor(diff / 604800)}周`
    }

    /**
     * 格式化最后活动时间
     */
    const formatLastActivity = (lastActivity) => {
      if (!lastActivity) return '未知'
      const date = typeof lastActivity === 'string' ? new Date(lastActivity) : lastActivity
      const now = new Date()
      const diff = Math.floor((now - date) / 1000)

      if (diff < 60) return '现在'
      if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`
      if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`
      return `${Math.floor(diff / 86400)}天前`
    }

    /**
     * 复制到剪贴板
     */
    const copyToClipboard = (text) => {
      navigator.clipboard.writeText(text).then(() => {
        notifySuccess('已复制', text)
      }).catch(() => {
        notifyError('复制失败', '请手动复制')
      })
    }

    /**
     * 复制设备信息
     */
    const copyDeviceInfo = () => {
      const info = `
设备名称: ${deviceData.value.name}
设备ID: ${deviceData.value.id}
IP地址: ${deviceData.value.ip}
浏览器: ${deviceData.value.browser.name} ${deviceData.value.browser.version}
操作系统: ${deviceData.value.os.name} ${deviceData.value.os.version}
已连接: ${formatConnectedTime(deviceData.value.connectedAt)}
最后活动: ${formatLastActivity(deviceData.value.lastActivity)}
`.trim()

      navigator.clipboard.writeText(info).then(() => {
        notifySuccess('已复制', '设备信息已复制到剪贴板')
      }).catch(() => {
        notifyError('复制失败', '请手动复制')
      })
    }

    /**
     * 重命名设备
     */
    const renameDevice = () => {
      const newName = prompt(`请输入新的设备名称（当前: ${deviceData.value.name}）:`)
      if (newName && newName.trim()) {
        emit('rename', {
          deviceId: deviceData.value.id,
          newName: newName.trim()
        })
        notifySuccess('设备已重命名', newName)
        close()
      }
    }

    /**
     * 断开连接
     */
    const disconnectDevice = () => {
      const confirm = window.confirm(`确定要断开 "${deviceData.value.name}" 的连接吗?`)
      if (confirm) {
        emit('disconnect', deviceData.value.id)
        notifySuccess('设备已断开', '连接已关闭')
        close()
      }
    }

    return {
      isOpen,
      deviceData,
      open,
      close,
      formatConnectedTime,
      formatLastActivity,
      copyToClipboard,
      copyDeviceInfo,
      renameDevice,
      disconnectDevice
    }
  }
}
</script>

<style scoped>
/* 模态框背景 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 999;
}

/* 模态框内容 */
.modal-content {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--modal-background);
  color: var(--text-color);
  border-radius: 12px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  max-width: 500px;
  width: 90%;
  max-height: 80vh;
  overflow-y: auto;
  z-index: 1000;
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translate(-50%, -48%);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%);
  }
}

/* 模态框头部 */
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px;
  border-bottom: 1px solid var(--border-color);
  background: linear-gradient(135deg, var(--accent-color) 0%, var(--gradient-purple) 100%);
  border-radius: 12px 12px 0 0;
}

.modal-title-area {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.device-icon {
  font-size: 32px;
}

.modal-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: white;
  word-break: break-word;
}

.device-id-small {
  margin: 4px 0 0 0;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.8);
  font-family: monospace;
}

.btn-close {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  padding: 0;
  color: white;
  opacity: 0.8;
  transition: opacity 0.2s ease;
}

.btn-close:hover {
  opacity: 1;
}

/* 模态框主体 */
.modal-body {
  padding: 20px;
}

/* 信息卡片 */
.info-card {
  background: var(--bg-highlight-light);
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
  border: 1px solid var(--border-color);
}

.card-title {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-color);
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 信息行 */
.info-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--border-color);
}

.info-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.info-label {
  font-weight: 600;
  color: var(--text-secondary);
  min-width: 100px;
  flex-shrink: 0;
}

.info-value {
  color: var(--text-color);
  word-break: break-all;
  flex: 1;
}

.info-value.mono {
  font-family: monospace;
  background-color: var(--input-background);
  padding: 2px 6px;
  border-radius: 3px;
  border: 1px solid var(--input-border);
}

.btn-copy {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  padding: 2px 6px;
  border-radius: 3px;
  transition: background-color 0.2s ease;
  flex-shrink: 0;
}

.btn-copy:hover {
  background-color: rgba(102, 126, 234, 0.1);
}

.user-agent {
  display: block;
  background-color: var(--input-background);
  padding: 6px 8px;
  border-radius: 3px;
  border: 1px solid var(--input-border);
  font-size: 11px;
  overflow-x: auto;
  font-family: monospace;
  margin-top: 4px;
  word-break: break-all;
}

/* 状态卡片 */
.status-card {
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.05) 0%, rgba(102, 126, 234, 0.05) 100%);
}

.status-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px;
  background: var(--modal-background);
  border-radius: 4px;
  border: 1px solid var(--border-color);
  font-size: 13px;
  color: var(--text-color);
}

.status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-indicator.online {
  background-color: var(--success-bright);
  box-shadow: 0 0 6px rgba(34, 197, 94, 0.5);
}

.signal-icon {
  font-size: 14px;
}

/* 操作按钮 */
.actions-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
}

.btn-primary, .btn-secondary, .btn-danger {
  padding: 10px 16px;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  width: 100%;
}

.btn-primary {
  background-color: var(--accent-color);
  color: white;
}

.btn-primary:hover {
  background-color: var(--accent-dark);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
}

.btn-secondary {
  background-color: var(--bg-highlight-light);
  color: var(--text-color);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background-color: var(--tile-hover-background);
  transform: translateY(-1px);
}

.btn-danger {
  background-color: var(--error-color);
  color: white;
}

.btn-danger:hover {
  background-color: var(--error-hover);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(239, 68, 68, 0.3);
}

/* 淡入淡出过渡 */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

/* 向上滑动过渡 */
.slide-up-enter-active, .slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from {
  opacity: 0;
  transform: translate(-50%, -45%);
}

.slide-up-leave-to {
  opacity: 0;
  transform: translate(-50%, -48%);
}
</style>
