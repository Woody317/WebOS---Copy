<template>
  <div class="notification-center">
    <transition-group name="notification-list" tag="div">
      <div
        v-for="notification in notifications"
        :key="notification.id"
        class="notification-item"
        :class="`notification-${notification.type}`"
      >
        <div class="notification-content">
          <div class="notification-header">
            <span class="notification-icon">{{ notification.icon }}</span>
            <span class="notification-title">{{ notification.title }}</span>
            <button class="notification-close" @click="removeNotification(notification.id)">✕</button>
          </div>
          <p class="notification-message">{{ notification.message }}</p>
        </div>
      </div>
    </transition-group>
  </div>
</template>

<script>
import { ref } from 'vue'

export default {
  name: 'NotificationCenter',
  setup() {
    const notifications = ref([])
    let notificationId = 0

    /**
     * 添加通知
     */
    const addNotification = (notification, duration = 5000) => {
      const id = ++notificationId
      const fullNotification = {
        id,
        icon: notification.icon || '📢',
        title: notification.title || '通知',
        message: notification.message || '',
        type: notification.type || 'info'
      }

      notifications.value.push(fullNotification)

      // 自动移除通知
      if (duration > 0) {
        setTimeout(() => {
          removeNotification(id)
        }, duration)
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
    }

    /**
     * 清空所有通知
     */
    const clearAll = () => {
      notifications.value = []
    }

    return {
      notifications,
      addNotification,
      removeNotification,
      clearAll
    }
  }
}
</script>

<style scoped>
.notification-center {
  position: fixed;
  top: 20px;
  right: 20px;
  max-width: 400px;
  pointer-events: none;
  z-index: 9999;
}

.notification-item {
  pointer-events: auto;
  margin-bottom: 12px;
  padding: 16px;
  background: var(--modal-background);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  animation: slideIn 0.3s ease-out;
}

.notification-item.notification-device-connected {
  border-left: 4px solid var(--teal-color);
  background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
}

.notification-item.notification-device-disconnected {
  border-left: 4px solid var(--error-color);
  background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
}

.notification-item.notification-file-uploaded {
  border-left: 4px solid var(--info-color);
  background: linear-gradient(135deg, #f0f9ff 0%, #eff6ff 100%);
}

.notification-item.notification-file-deleted {
  border-left: 4px solid var(--warning-color);
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
}

.notification-item.notification-file-modified {
  border-left: 4px solid var(--notification-link);
  background: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%);
}

.notification-item.notification-folder-created {
  border-left: 4px solid var(--notification-cyan);
  background: linear-gradient(135deg, #f0f9fa 0%, #ecfdf5 100%);
}

.notification-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.notification-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.notification-icon {
  font-size: 24px;
  flex-shrink: 0;
}

.notification-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-color);
  flex: 1;
}

.notification-close {
  background: none;
  border: none;
  font-size: 16px;
  color: var(--gray-medium);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.notification-close:hover {
  background: var(--bg-highlight-light);
  color: var(--gray-medium-dark);
}

.notification-message {
  margin: 0;
  font-size: 13px;
  color: var(--gray-medium-dark);
  line-height: 1.4;
  padding-left: 36px;
}

/* 动画 */
@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(400px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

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

:global(html[data-theme='dark']) .notification-item.notification-device-connected {
  background: linear-gradient(135deg, rgba(34, 197, 94, 0.14) 0%, rgba(16, 185, 129, 0.1) 100%);
}

:global(html[data-theme='dark']) .notification-item.notification-device-disconnected {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.18) 0%, rgba(185, 28, 28, 0.12) 100%);
}

:global(html[data-theme='dark']) .notification-item.notification-file-uploaded {
  background: linear-gradient(135deg, rgba(59, 130, 246, 0.17) 0%, rgba(37, 99, 235, 0.12) 100%);
}

:global(html[data-theme='dark']) .notification-item.notification-file-deleted {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(180, 83, 9, 0.12) 100%);
}

:global(html[data-theme='dark']) .notification-item.notification-file-modified {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.16) 0%, rgba(109, 40, 217, 0.11) 100%);
}

:global(html[data-theme='dark']) .notification-item.notification-folder-created {
  background: linear-gradient(135deg, rgba(6, 182, 212, 0.16) 0%, rgba(13, 148, 136, 0.1) 100%);
}

/* 响应式设计 */
@media (max-width: 640px) {
  .notification-center {
    max-width: calc(100% - 20px);
    left: 10px;
    right: 10px;
  }

  .notification-item {
    margin-bottom: 8px;
    padding: 12px;
  }

  .notification-message {
    font-size: 12px;
  }
}
</style>
