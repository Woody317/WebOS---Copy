/**
 * 全局通知管理 API
 * 提供简单的方式在应用中显示通知
 * 所有通知都通过统一的通知控制器发送
 */

import { notificationController } from './notificationController'

/**
 * 设置通知组件引用（保留此函数以兼容旧代码，但不再使用）
 * @deprecated 使用 notificationController 代替
 * @param {Object} ref - NotificationSystem 组件的 ref (已过时)
 */
export const setNotificationRef = (ref) => {
  // 此函数已过时，但保留以兼容旧代码
  console.log('⚠️ setNotificationRef 已过时，请使用 notificationController 替代')
}

/**
 * 显示通知
 * @param {Object} options - 通知选项
 * @returns 不返回任何值
 */
export const notify = (options = {}) => {
  notificationController.show(options)
}

/**
 * 显示成功通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 */
export const notifySuccess = (title, message = '', duration = 3000) => {
  notificationController.success(title, message, duration)
}

/**
 * 显示错误通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 */
export const notifyError = (title, message = '', duration = 5000) => {
  notificationController.error(title, message, duration)
}

/**
 * 显示警告通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 */
export const notifyWarning = (title, message = '', duration = 4000) => {
  notificationController.warning(title, message, duration)
}

/**
 * 显示信息通知
 * @param {string} title - 标题
 * @param {string} message - 消息内容
 * @param {number} duration - 显示时长 (ms)
 */
export const notifyInfo = (title, message = '', duration = 3000) => {
  notificationController.info(title, message, duration)
}

export default {
  setNotificationRef,
  notify,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo
}
