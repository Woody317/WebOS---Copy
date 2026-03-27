/**
 * 全局通知管理 API
 * 提供简单的方式在应用中显示通知
 */

let notificationRef = null

/**
 * 设置通知组件引用
 * @param {Object} ref - NotificationSystem 组件的 ref
 */
export const setNotificationRef = (ref) => {
  notificationRef = ref
}

/**
 * 显示通知
 * @param {Object} options - 通知选项
 * @returns {number} 通知ID
 */
export const notify = (options = {}) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化，请先调用 setNotificationRef()')
    return -1
  }
  return notificationRef.show(options)
}

/**
 * 显示成功通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 * @returns {number} 通知ID
 */
export const notifySuccess = (title, message = '', duration = 3000) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return -1
  }
  return notificationRef.success(title, message, duration)
}

/**
 * 显示错误通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 * @returns {number} 通知ID
 */
export const notifyError = (title, message = '', duration = 5000) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return -1
  }
  return notificationRef.error(title, message, duration)
}

/**
 * 显示警告通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 * @returns {number} 通知ID
 */
export const notifyWarning = (title, message = '', duration = 4000) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return -1
  }
  return notificationRef.warning(title, message, duration)
}

/**
 * 显示信息通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 * @returns {number} 通知ID
 */
export const notifyInfo = (title, message = '', duration = 3000) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return -1
  }
  return notificationRef.info(title, message, duration)
}

/**
 * 移除指定通知
 * @param {number} id - 通知ID
 */
export const removeNotification = (id) => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return
  }
  notificationRef.removeNotification(id)
}

/**
 * 清除所有通知
 */
export const clearAllNotifications = () => {
  if (!notificationRef) {
    console.warn('❌ 通知系统未初始化')
    return
  }
  notificationRef.clear()
}

export default {
  setNotificationRef,
  notify,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo,
  removeNotification,
  clearAllNotifications
}
