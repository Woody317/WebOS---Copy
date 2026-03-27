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
import { ref, defineComponent } from 'vue'

let notificationId = 0

export default defineComponent({
  name: 'NotificationSystem',
  setup() {
    const notifications = ref([])
    const autoCloseTimers = new Map()

    /**
     * 显示通知
     */
    const show = (options = {}) => {
      const {
        title = '通知',
        message = '',
        type = 'info',  // success, error, warning, info
        duration = 4000,
        autoClose = true,
        closable = true
      } = options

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
     * 显示成功通知
     */
    const success = (title, message = '', duration = 3000) => {
      return show({
        title,
        message,
        type: 'success',
        duration,
        autoClose: true,
        closable: true
      })
    }

    /**
     * 显示错误通知
     */
    const error = (title, message = '', duration = 5000) => {
      return show({
        title,
        message,
        type: 'error',
        duration,
        autoClose: true,
        closable: true
      })
    }

    /**
     * 显示警告通知
     */
    const warning = (title, message = '', duration = 4000) => {
      return show({
        title,
        message,
        type: 'warning',
        duration,
        autoClose: true,
        closable: true
      })
    }

    /**
     * 显示信息通知
     */
    const info = (title, message = '', duration = 3000) => {
      return show({
        title,
        message,
        type: 'info',
        duration,
        autoClose: true,
        closable: true
      })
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
        info: 'ℹ️'
      }
      return icons[type] || '📬'
    }

    return {
      notifications,
      show,
      success,
      error,
      warning,
      info,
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
}

.notification {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  margin-bottom: 12px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(10px);
  pointer-events: auto;
  min-width: 300px;
  max-width: 400px;
  position: relative;
  overflow: hidden;
}

.notification::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
}

/* 通知类型颜色 */
.notification-success::before {
  background-color: #22c55e;
}

.notification-success {
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.1) 0%, rgba(34, 197, 94, 0.05) 100%);
}

.notification-error::before {
  background-color: #ef4444;
}

.notification-error {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(239, 68, 68, 0.05) 100%);
}

.notification-warning::before {
  background-color: #f59e0b;
}

.notification-warning {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(245, 158, 11, 0.05) 100%);
}

.notification-info::before {
  background-color: #3b82f6;
}

.notification-info {
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(59, 130, 246, 0.05) 100%);
}

.notification-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.notification-content {
  flex: 1;
  min-width: 0;
}

.notification-title {
  font-weight: 600;
  color: #1f2937;
  font-size: 14px;
  margin-bottom: 2px;
}

.notification-message {
  color: #6b7280;
  font-size: 12px;
  line-height: 1.4;
}

.notification-close {
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  font-size: 16px;
  padding: 0;
  margin-left: 8px;
  flex-shrink: 0;
  transition: color 0.2s ease;
}

.notification-close:hover {
  color: #374151;
}

.notification-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 2px;
  background: currentColor;
  animation: progress linear forwards;
  opacity: 0.5;
}

@keyframes progress {
  from {
    width: 100%;
  }
  to {
    width: 0%;
  }
}

/* 过渡动画 */
.notification-list-enter-active,
.notification-list-leave-active {
  transition: all 0.3s ease;
}

.notification-list-enter-from {
  opacity: 0;
  transform: translateX(400px);
}

.notification-list-leave-to {
  opacity: 0;
  transform: translateX(400px);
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
