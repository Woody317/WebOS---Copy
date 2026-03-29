// MacOS风格对话框API
let dialogComponentRef = null

/**
 * 设置对话框组件引用
 * @param {Object} ref - Vue组件实例
 */
export function setDialogRef(ref) {
  dialogComponentRef = ref
}

/**
 * 显示确认对话框
 * @param {Object} options - 对话框选项
 * @param {string} options.title - 标题
 * @param {string} options.message - 消息内容
 * @param {string} options.confirmText - 确认按钮文字
 * @param {string} options.cancelText - 取消按钮文字
 * @param {boolean} options.showCancel - 是否显示取消按钮
 * @param {string} options.type - 类型 ('default' | 'danger')
 * @param {string} options.icon - 图标emoji
 * @returns {Promise<boolean>} 用户选择（true=确认, false=取消）
 */
export async function showConfirm(options = {}) {
  if (!dialogComponentRef) {
    console.warn('对话框组件未初始化，使用浏览器默认confirm')
    return window.confirm(options.message || '确认此操作？')
  }

  const {
    title = '确认',
    message = '',
    confirmText = '确认',
    cancelText = '取消',
    showCancel = true,
    type = 'default',
    icon = ''
  } = options

  // 更新组件props（需要组件支持）
  if (dialogComponentRef.updateOptions) {
    dialogComponentRef.updateOptions({
      title,
      message,
      confirmText,
      cancelText,
      showCancel,
      type,
      icon
    })
  }

  return await dialogComponentRef.show()
}

/**
 * 显示提示对话框（只有确认按钮）
 * @param {Object} options - 对话框选项
 * @param {string} options.title - 标题
 * @param {string} options.message - 消息内容
 * @param {string} options.confirmText - 确认按钮文字
 * @param {string} options.icon - 图标emoji
 * @returns {Promise<boolean>}
 */
export async function showAlert(options = {}) {
  return await showConfirm({
    ...options,
    showCancel: false,
    confirmText: options.confirmText || '好的'
  })
}

/**
 * 显示删除确认对话框
 * @param {string} itemName - 要删除的项目名称
 * @returns {Promise<boolean>}
 */
export async function confirmDelete(itemName) {
  return await showConfirm({
    title: '确认删除',
    message: `确定要删除 "${itemName}" 吗？此操作无法撤销。`,
    confirmText: '删除',
    cancelText: '取消',
    type: 'danger',
    icon: '🗑️'
  })
}

/**
 * 显示危险操作确认对话框
 * @param {string} message - 消息内容
 * @param {string} title - 标题
 * @returns {Promise<boolean>}
 */
export async function confirmDanger(message, title = '警告') {
  return await showConfirm({
    title,
    message,
    confirmText: '继续',
    cancelText: '取消',
    type: 'danger',
    icon: '⚠️'
  })
}

export default {
  setDialogRef,
  showConfirm,
  showAlert,
  confirmDelete,
  confirmDanger
}
