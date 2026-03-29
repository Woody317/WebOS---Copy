<template>
  <div class="notification-container">
    <!-- 通知列表 -->
    <transition-group name="notification-list" tag="div">
      <div 
        v-for="notification in notifications"
        :key="notification.id"
        class="notification"
        :class="[`notification-${notification.type}`, { 'is-closable': notification.closable }]"
        @mouseenter="pauseAutoClose(notification.id)"
        @mouseleave="resumeAutoClose(notification.id)"
      >
        <!-- 通知图标 -->
        <div class="notification-icon">
          {{ getIcon(notification.type) }}
        </div>

        <!-- 通知内容 -->
        <div class="notification-content">
          <div class="notification-title">{{ notification.title }}</div>
          <div v-if="notification.message" class="notification-message">
            {{ notification.message }}
          </div>
        </div>

        <!-- 关闭按钮 -->
        <button 
          v-if="notification.closable"
          class="notification-close"
          @click="removeNotification(notification.id)"
          title="关闭"
        >
          ✕
        </button>

        <!-- 自动关闭进度条 -->
        <div 
          v-if="notification.autoClose"
          class="notification-progress"
          :style="{ 
            animationDuration: notification.duration + 'ms'
          }"
        ></div>
      </div>
    </transition-group>
  </div>
</template>

<script>
import { ref, defineComponent, onMounted, onUnmounted } from 'vue'

let notificationId = 0

export default defineComponent({
  name: 'NotificationSystem',
  setup() {
    const notifications = ref([])
    const autoCloseTimers = new Map()

    /**
     * 显示通知 - 由通知控制器触发
     */
    const displayNotification = (event) => {
      const data = event.detail || {}
      const {
        title = '通知',
        message = '',
        type = 'info',
        duration = 4000,
        autoClose = true,
        closable = true
      } = data

      const id = ++notificationId

      notifications.value.push({
        id,
        title,
        message,
        type,
        duration,
        autoClose,
        closable
      })

      console.log('📺 通知系统显示:', { id, title, message })

      // 设置自动关闭
      if (autoClose && duration > 0) {
        const timer = setTimeout(() => {
          removeNotification(id)
        }, duration)
        autoCloseTimers.set(id, timer)
      }

      return id
    }

    /**
     * 移除通知
     */
    const removeNotification = (id) => {
      const index = notifications.value.findIndex(n => n.id === id)
      if (index > -1) {
        notifications.value.splice(index, 1)
      }

      // 清除计时器
      if (autoCloseTimers.has(id)) {
        clearTimeout(autoCloseTimers.get(id))
        autoCloseTimers.delete(id)
      }
    }

    /**
     * 暂停自动关闭
     */
    const pauseAutoClose = (id) => {
      if (autoCloseTimers.has(id)) {
        clearTimeout(autoCloseTimers.get(id))
      }
    }

    /**
     * 恢复自动关闭
     */
    const resumeAutoClose = (id) => {
      const notification = notifications.value.find(n => n.id === id)
      if (notification && notification.autoClose && notification.duration > 0) {
        const timer = setTimeout(() => {
          removeNotification(id)
        }, notification.duration)
        autoCloseTimers.set(id, timer)
      }
    }

    /**
     * 清除所有通知
     */
    const clear = () => {
      notifications.value = []
      autoCloseTimers.forEach(timer => clearTimeout(timer))
      autoCloseTimers.clear()
    }

    /**
     * 获取通知图标
     */
    const getIcon = (type) => {
      const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️',
        'device-connected': '📱',
        'device-disconnected': '📵'
      }
      return icons[type] || '📬'
    }

    /**
     * 组件挂载
     */
    onMounted(() => {
      console.log('🔔 通知系统已初始化')
      
      // 只监听一个事件：通知控制器发来的 notification-display 事件
      window.addEventListener('notification-display', displayNotification)
    })

    /**
     * 组件卸载
     */
    onUnmounted(() => {
      console.log('🔔 通知系统已卸载')
      window.removeEventListener('notification-display', displayNotification)
      clear()
    })

    return {
      notifications,
      removeNotification,
      pauseAutoClose,
      resumeAutoClose,
      clear,
      getIcon
    }
  }
})
</script>

<style scoped>
.notification-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 99999;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto;
}

.notification-list-enter-active,
.notification-list-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.notification-list-enter-from {
  opacity: 0;
  transform: translateX(400px) scale(0.95);
}

.notification-list-leave-to {
  opacity: 0;
  transform: translateX(400px) scale(0.95);
}

.notification {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
  background: rgba(255, 255, 255, 0.98);
  border-radius: 10px;
  box-shadow: 
    0 16px 40px rgba(0, 0, 0, 0.12),
    0 0 1px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  pointer-events: auto;
  min-width: 320px;
  max-width: 420px;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(0, 0, 0, 0.05);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  animation: slideInRight 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes slideInRight {
  from {
    opacity: 0;
    transform: translateX(400px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.notification:hover {
  box-shadow: 
    0 20px 50px rgba(0, 0, 0, 0.15),
    0 0 1px rgba(0, 0, 0, 0.1);
}

.notification-icon {
  font-size: 24px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}

.notification-content {
  flex: 1;
  min-width: 0;
}

.notification-title {
  font-weight: 600;
  color: #1f2937;
  font-size: 14px;
  margin-bottom: 4px;
  letter-spacing: 0.3px;
}

.notification-message {
  color: #6b7280;
  font-size: 13px;
  line-height: 1.45;
  margin: 0;
}

.notification-close {
  background: transparent;
  border: none;
  color: #d1d5db;
  cursor: pointer;
  font-size: 16px;
  padding: 4px 4px;
  margin-left: 8px;
  margin-top: -4px;
  flex-shrink: 0;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 4px;
}

.notification-close:hover {
  background: rgba(0, 0, 0, 0.08);
  color: #374151;
}

.notification-close:active {
  background: rgba(0, 0, 0, 0.12);
}

.notification-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 1px;
  background: linear-gradient(90deg, #3b82f6, #667eea, #764ba2);
  animation: progress linear forwards;
  opacity: 0.6;
}

@keyframes progress {
  from {
    width: 100%;
  }
  to {
    width: 0%;
  }
}

/* 深色模式支持 */
@media (prefers-color-scheme: dark) {
  .notification {
    background: rgba(31, 41, 55, 0.95);
    border-color: rgba(255, 255, 255, 0.1);
    box-shadow: 
      0 16px 40px rgba(0, 0, 0, 0.4),
      0 0 1px rgba(0, 0, 0, 0.3);
  }

  .notification-title {
    color: #e5e7eb;
    letter-spacing: 0.3px;
  }

  .notification-message {
    color: #9ca3af;
  }

  .notification-close {
    color: #6b7280;
  }

  .notification-close:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #d1d5db;
  }

  .notification-close:active {
    background: rgba(255, 255, 255, 0.15);
  }
}

/* 通知类型特定样式（可选强调） */
.notification.is-closable {
  padding-right: 12px;
}

/* 响应式设计 */
@media (max-width: 480px) {
  .notification-container {
    top: 10px;
    right: 10px;
    left: 10px;
  }

  .notification {
    min-width: auto;
    max-width: none;
    margin-bottom: 8px;
  }
}
</style>
