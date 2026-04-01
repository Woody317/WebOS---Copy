<template>
  <div v-if="isOpen" class="modal-overlay" @click.self="close">
    <div class="modal-dialog">
      <div class="modal-header">
        <h3>🔐 修改密码</h3>
        <button class="modal-close" @click="close">✕</button>
      </div>

      <form @submit.prevent="handleSubmit" class="modal-body">
        <!-- 旧密码 -->
        <div class="form-group">
          <label for="old-password">旧密码</label>
          <div class="password-input-group">
            <input
              id="old-password"
              v-model="form.oldPassword"
              :type="showOldPassword ? 'text' : 'password'"
              class="form-input"
              placeholder="输入当前密码"
              required
            />
            <button
              type="button"
              class="toggle-password"
              @click="showOldPassword = !showOldPassword"
            >
              {{ showOldPassword ? '🙈' : '👁️' }}
            </button>
          </div>
        </div>

        <!-- 新密码 -->
        <div class="form-group">
          <label for="new-password">
            新密码
            <span class="password-strength">强度: {{ passwordStrength }}</span>
          </label>
          <div class="password-input-group">
            <input
              id="new-password"
              v-model="form.newPassword"
              :type="showNewPassword ? 'text' : 'password'"
              class="form-input"
              placeholder="输入新密码（至少6个字符）"
              required
              @input="updatePasswordStrength"
            />
            <button
              type="button"
              class="toggle-password"
              @click="showNewPassword = !showNewPassword"
            >
              {{ showNewPassword ? '🙈' : '👁️' }}
            </button>
          </div>
          <div v-if="form.newPassword" class="strength-bar">
            <div :class="`strength-fill strength-${passwordLevel}`"></div>
          </div>
          <p v-if="passwordHint" class="password-hint">{{ passwordHint }}</p>
        </div>

        <!-- 确认密码 -->
        <div class="form-group">
          <label for="confirm-password">确认新密码</label>
          <div class="password-input-group">
            <input
              id="confirm-password"
              v-model="form.confirmPassword"
              :type="showConfirmPassword ? 'text' : 'password'"
              class="form-input"
              placeholder="再次输入新密码"
              required
            />
            <button
              type="button"
              class="toggle-password"
              @click="showConfirmPassword = !showConfirmPassword"
            >
              {{ showConfirmPassword ? '🙈' : '👁️' }}
            </button>
          </div>
          <p v-if="passwordMismatch" class="error-text">⚠️ 两次输入的密码不一致</p>
          <p v-if="form.confirmPassword && !passwordMismatch" class="success-text">
            ✅ 密码匹配
          </p>
        </div>

        <!-- 错误提示 -->
        <div v-if="error" class="error-message">
          ❌ {{ error }}
        </div>

        <!-- 按钮 -->
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="close">
            取消
          </button>
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="isSubmitting || !isFormValid"
          >
            {{ isSubmitting ? '修改中...' : '确定修改' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue'
import { authAPI } from '../api/client.js'

export default {
  name: 'PasswordChangeModal',
  emits: ['close', 'success'],
  setup(props, { emit }) {
    const isOpen = ref(false)
    const isSubmitting = ref(false)
    const error = ref(null)
    
    const showOldPassword = ref(false)
    const showNewPassword = ref(false)
    const showConfirmPassword = ref(false)

    const form = ref({
      oldPassword: '',
      newPassword: '',
      confirmPassword: ''
    })

    /**
     * 打开模态框
     */
    const open = () => {
      isOpen.value = true
      resetForm()
    }

    /**
     * 关闭模态框
     */
    const close = () => {
      isOpen.value = false
      resetForm()
    }

    /**
     * 重置表单
     */
    const resetForm = () => {
      form.value = {
        oldPassword: '',
        newPassword: '',
        confirmPassword: ''
      }
      error.value = null
      showOldPassword.value = false
      showNewPassword.value = false
      showConfirmPassword.value = false
    }

    /**
     * 密码强度计算
     */
    const updatePasswordStrength = () => {
      // 重置错误
      error.value = null
    }

    const passwordStrength = computed(() => {
      const pwd = form.value.newPassword
      if (!pwd) return '弱'
      
      let strength = 0
      if (pwd.length >= 8) strength++
      if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++
      if (/[0-9]/.test(pwd)) strength++
      if (/[!@#$%^&*]/.test(pwd)) strength++
      
      const levels = ['很弱', '弱', '中等', '强', '很强']
      return levels[Math.min(strength, levels.length - 1)]
    })

    const passwordLevel = computed(() => {
      const pwd = form.value.newPassword
      if (!pwd) return 'weak'
      
      let strength = 0
      if (pwd.length >= 8) strength++
      if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) strength++
      if (/[0-9]/.test(pwd)) strength++
      if (/[!@#$%^&*]/.test(pwd)) strength++
      
      return ['weak', 'weak', 'medium', 'strong', 'very-strong'][Math.min(strength, 4)]
    })

    const passwordHint = computed(() => {
      const pwd = form.value.newPassword
      if (!pwd) return ''
      
      const hints = []
      if (pwd.length < 8) hints.push('至少8个字符更安全')
      if (!/[a-z]/.test(pwd)) hints.push('添加小写字母')
      if (!/[A-Z]/.test(pwd)) hints.push('添加大写字母')
      if (!/[0-9]/.test(pwd)) hints.push('添加数字')
      if (!/[!@#$%^&*]/.test(pwd)) hints.push('添加特殊字符')
      
      return hints.slice(0, 2).join('、')
    })

    const passwordMismatch = computed(() => {
      return form.value.newPassword && form.value.confirmPassword && 
             form.value.newPassword !== form.value.confirmPassword
    })

    const isFormValid = computed(() => {
      return (
        form.value.oldPassword &&
        form.value.newPassword &&
        form.value.confirmPassword &&
        !passwordMismatch.value &&
        form.value.newPassword.length >= 6
      )
    })

    /**
     * 提交表单
     */
    const handleSubmit = async () => {
      if (!isFormValid.value) return

      isSubmitting.value = true
      error.value = null

      try {
        await authAPI.changePassword(
          form.value.oldPassword,
          form.value.newPassword,
          form.value.confirmPassword
        )
        
        emit('success')
        close()
        alert('✅ 密码修改成功！')
      } catch (err) {
        error.value = err.response?.data?.error || err.message || '修改密码失败'
        console.error('修改密码失败:', err)
      } finally {
        isSubmitting.value = false
      }
    }

    return {
      isOpen,
      isSubmitting,
      error,
      showOldPassword,
      showNewPassword,
      showConfirmPassword,
      form,
      passwordStrength,
      passwordLevel,
      passwordHint,
      passwordMismatch,
      isFormValid,
      open,
      close,
      handleSubmit
    }
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
}

.modal-dialog {
  background: var(--modal-background);
  color: var(--text-color);
  border-radius: 12px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  max-width: 400px;
  width: 90%;
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid var(--border-color);
  background: linear-gradient(135deg, var(--accent-color) 0%, var(--gradient-purple) 100%);
  color: white;
}

.modal-header h3 {
  margin: 0;
  font-size: 18px;
}

.modal-close {
  background: none;
  border: none;
  color: white;
  font-size: 24px;
  cursor: pointer;
  padding: 0 8px;
}

.modal-body {
  padding: 20px;
  color: var(--text-color);
}

.modal-footer {
  display: flex;
  gap: 12px;
  padding: 20px;
  border-top: 1px solid var(--border-color);
  justify-content: flex-end;
}

/* 表单元素 */
.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 500;
  font-size: 14px;
  color: var(--text-color);
  margin-bottom: 8px;
}

.password-strength {
  font-weight: normal;
  color: var(--accent-color);
  font-size: 12px;
}

.password-input-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-input {
  flex: 1;
  padding: 10px;
  border: 1px solid var(--input-border);
  border-radius: 6px;
  font-size: 14px;
  transition: all 0.2s ease;
  background: var(--input-background);
  color: var(--text-color);
}

.form-input:focus {
  outline: none;
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.toggle-password {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  padding: 6px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.toggle-password:hover {
  background: var(--bg-highlight-light);
}

.strength-bar {
  height: 6px;
  background: var(--bg-highlight-light);
  border-radius: 3px;
  overflow: hidden;
  margin-top: 8px;
}

.strength-fill {
  height: 100%;
  width: 100%;
  transition: all 0.3s ease;
}

.strength-fill.strength-weak {
  width: 25%;
  background: var(--error-color);
}

.strength-fill.strength-medium {
  width: 50%;
  background: var(--warning-color);
}

.strength-fill.strength-strong {
  width: 75%;
  background: var(--teal-color);
}

.strength-fill.strength-very-strong {
  width: 100%;
  background: var(--info-color);
}

.password-hint {
  margin: 8px 0 0 0;
  font-size: 12px;
  color: var(--warning-color);
}

.error-text {
  margin: 8px 0 0 0;
  font-size: 12px;
  color: var(--error-color);
}

.success-text {
  margin: 8px 0 0 0;
  font-size: 12px;
  color: var(--teal-color);
}

.error-message {
  padding: 12px;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid var(--error-color);
  border-radius: 6px;
  color: var(--error-hover);
  font-size: 14px;
  margin-bottom: 16px;
}

/* 按钮 */
.btn {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--accent-color) 0%, var(--gradient-purple) 100%);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--bg-highlight-light);
  color: var(--text-color);
}

.btn-secondary:hover {
  background: var(--tile-hover-background);
}
</style>
