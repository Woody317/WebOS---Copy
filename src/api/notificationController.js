/**
 * 统一的通知控制器
 * 所有通知发送都必须通过此控制器
 * 集中管理：去重、转发、跨标签页同步
 */

// 记录最近的通知，用于去重
const recentNotifications = new Map()
const DEDUP_TIMEOUT = 2000 // 2秒内相同通知视为重复（增加窗口以防止多次重复）

// 生成通知唯一标识
const getNotificationKey = (notification) => {
  const { title, message, type } = notification
  return `${type}:${title}:${message}`
}

// 检查是否是重复通知
const isDuplicate = (notification) => {
  const key = getNotificationKey(notification)
  const lastTime = recentNotifications.get(key)
  
  if (!lastTime) return false
  
  const timeSinceLastNotification = Date.now() - lastTime
  return timeSinceLastNotification < DEDUP_TIMEOUT
}

// 记录通知时间
const recordNotification = (notification) => {
  const key = getNotificationKey(notification)
  recentNotifications.set(key, Date.now())
  
  // 清理过期记录（防止内存泄漏）
  setTimeout(() => {
    recentNotifications.delete(key)
  }, DEDUP_TIMEOUT + 100)
}

/**
 * 通知控制器 - 唯一真实源头
 */
export const notificationController = {
  /**
   * 显示通知 - 所有通知必须通过此方法
   * @param {Object} options - 通知选项
   * @param {string} options.title - 标题
   * @param {string} options.message - 消息
   * @param {string} options.type - 类型 (success, error, warning, info)
   * @param {number} options.duration - 显示时长 (ms)
   * @param {boolean} options.autoClose - 是否自动关闭
   * @param {boolean} options.closable - 是否可手动关闭
   */
  show(options = {}) {
    const {
      title = '通知',
      message = '',
      type = 'info',
      duration = 4000,
      autoClose = true,
      closable = true
    } = options

    // 检查去重
    if (isDuplicate({ title, message, type })) {
      console.log('⏭️  跳过重复通知:', { title, message })
      return
    }

    // 记录此通知
    recordNotification({ title, message, type })

    const notificationData = {
      title,
      message,
      type,
      duration,
      autoClose,
      closable,
      timestamp: Date.now()
    }

    console.log('📤 通知控制器发送:', notificationData)

    // 发送本地事件 - 唯一的事件源
    window.dispatchEvent(new CustomEvent('notification-display', {
      detail: notificationData
    }))
  },

  /**
   * 显示成功通知
   */
  success(title, message = '', duration = 3000) {
    this.show({ title, message, type: 'success', duration, autoClose: true, closable: true })
  },

  /**
   * 显示错误通知
   */
  error(title, message = '', duration = 5000) {
    this.show({ title, message, type: 'error', duration, autoClose: true, closable: true })
  },

  /**
   * 显示警告通知
   */
  warning(title, message = '', duration = 4000) {
    this.show({ title, message, type: 'warning', duration, autoClose: true, closable: true })
  },

  /**
   * 显示信息通知
   */
  info(title, message = '', duration = 3000) {
    this.show({ title, message, type: 'info', duration, autoClose: true, closable: true })
  },

  // 广播到其他标签页的逻辑已移除
  // 现在 notificationController 只在当前标签页内派发 notification-display 事件
}

export default notificationController
