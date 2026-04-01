<template>
  <div class="login-container">
    <div class="login-box">
      <!-- Logo 和标题 -->
      <div class="login-header">
        <div class="logo">📁</div>
        <h1>WebOS Share</h1>
        <p class="subtitle">个人共享操作系统</p>
      </div>

      <!-- 错误信息 -->
      <div class="error-message" v-if="error">
        <span class="error-icon">⚠️</span>
        {{ error }}
      </div>

      <!-- 加载状态 -->
      <div class="loading-message" v-if="loading">
        <span class="spinner"></span>
        正在验证...
      </div>

      <!-- 登录表单 -->
      <form @submit.prevent="handleLogin" v-if="!loading">
        <div class="form-group">
          <label for="password">密码</label>
          <div class="password-input-group">
            <input
              :type="showPassword ? 'text' : 'password'"
              id="password"
              v-model="password"
              placeholder="请输入密码"
              @keyup.enter="handleLogin"
              :disabled="loading"
            />
            <button
              type="button"
              class="toggle-password"
              @click="showPassword = !showPassword"
              :title="showPassword ? '隐藏' : '显示'"
            >
              {{ showPassword ? '🙈' : '👁️' }}
            </button>
          </div>
        </div>

        <!-- 记住我 -->
        <div class="form-group checkbox">
          <input
            type="checkbox"
            id="remember"
            v-model="rememberMe"
          />
          <label for="remember">记住我的设备</label>
        </div>

        <!-- 登录按钮 -->
        <button type="submit" class="login-btn" :disabled="loading">
          {{ loading ? '登录中...' : '登   录' }}
        </button>
      </form>

      <!-- 底部信息 -->
      <div class="login-footer">
        <p class="footer-text">
          💡 提示：初始密码为 <code>Simmy8311</code>
        </p>
      </div>
    </div>

    <!-- 右侧装饰 -->
    <div class="decoration">
      <div class="circle circle1"></div>
      <div class="circle circle2"></div>
      <div class="circle circle3"></div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { getAPIBase } from '../api/client.js'

export default {
  name: 'LoginPage',
  emits: ['login'],
  setup(props, { emit }) {
    const API_BASE = getAPIBase()
    const password = ref('')
    const showPassword = ref(false)
    const rememberMe = ref(false)
    const loading = ref(false)
    const error = ref('')

    // 页面加载时检查是否有 token 在 URL 中（二维码登录）
    onMounted(() => {
      const urlParams = new URLSearchParams(window.location.search)
      const token = urlParams.get('token')

      if (token) {
        handleQRCodeLogin(token)
      }
    })

    /**
     * 处理登录
     */
    const handleLogin = async () => {
      error.value = ''
      
      if (!password.value) {
        error.value = '请输入密码'
        return
      }

      loading.value = true

      try {
        const currentDeviceName = `${getDeviceType()} - ${new Date().toLocaleDateString()}`
        const response = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            password: password.value,
            deviceName: currentDeviceName
          })
        })

        if (!response) {
          throw new Error('网络错误：无法连接到服务器')
        }

        // 关键修复：先将响应克隆，避免响应流被重复读取
        const responseClone = response.clone()
        let data = null
        let errorMsg = '登录失败'

        try {
          // 尝试解析为 JSON
          data = await response.json()
        } catch (parseErr) {
          // JSON 解析失败，尝试读取为文本获取错误信息
          console.warn('⚠️ JSON 解析失败:', parseErr.message)
          try {
            const text = await responseClone.text()
            console.warn('响应内容:', text)
            errorMsg = text || `服务器错误 (${response.status})`
          } catch (textErr) {
            console.warn('无法读取响应内容:', textErr.message)
            errorMsg = `服务器错误 (${response.status})`
          }
          
          throw new Error(errorMsg)
        }

        // 检查响应状态
        if (!response.ok) {
          errorMsg = data?.error || data?.message || `服务器错误 (${response.status})`
          throw new Error(errorMsg)
        }

        // 验证响应数据
        if (!data.token) {
          throw new Error(data?.error || '登录失败：token 未生成')
        }

        // 保存 token 和设备名称
        localStorage.setItem('webos_token', data.token)
        localStorage.setItem('webos_device_name', currentDeviceName)
        
        if (rememberMe.value) {
          localStorage.setItem('webos_remember_device', 'true')
        }

        // 清除 URL 中的 token 参数
        window.history.replaceState({}, document.title, window.location.pathname)

        // 登录成功，触发事件
        console.log('✅ 登录成功')
        emit('login', data.token)
      } catch (err) {
        error.value = err.message || '登录失败，请重试'
        console.error('❌ 登录错误:', err)
      } finally {
        loading.value = false
      }
    }

    /**
     * 处理二维码登录
     */
    const handleQRCodeLogin = async (token) => {
      error.value = ''
      loading.value = true

      try {
        // 验证 token
        const response = await fetch(`${API_BASE}/auth/qrcode-login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token })
        })

        if (!response) {
          throw new Error('网络错误：无法连接到服务器')
        }

        // 关键修复：先将响应克隆，避免响应流被重复读取
        const responseClone = response.clone()
        let data = null
        let errorMsg = '二维码登录失败'

        try {
          // 尝试解析为 JSON
          data = await response.json()
        } catch (parseErr) {
          // JSON 解析失败，尝试读取为文本获取错误信息
          console.warn('⚠️ JSON 解析失败:', parseErr.message)
          try {
            const text = await responseClone.text()
            console.warn('响应内容:', text)
            errorMsg = text || `服务器错误 (${response.status})`
          } catch (textErr) {
            console.warn('无法读取响应内容:', textErr.message)
            errorMsg = `服务器错误 (${response.status})`
          }
          
          throw new Error(errorMsg)
        }

        // 检查响应状态
        if (!response.ok) {
          errorMsg = data?.error || data?.message || `服务器错误 (${response.status})`
          throw new Error(errorMsg)
        }

        // 验证响应数据
        if (!data.token) {
          throw new Error(data?.error || '二维码登录失败：token 未生成')
        }

        // 保存 token
        localStorage.setItem('webos_token', data.token)
        localStorage.setItem('webos_remember_device', 'true')

        console.log('✅ 二维码登录成功')
        
        // 清除URL中的token参数，防止刷新后重复登录
        window.history.replaceState({}, document.title, window.location.pathname)
        
        emit('login', data.token)
      } catch (err) {
        error.value = '二维码已过期或无效，请手动输入密码'
        console.error('❌ 二维码登录错误:', err)
        loading.value = false
      }
    }

    /**
     * 获取设备类型
     */
    const getDeviceType = () => {
      const ua = navigator.userAgent
      if (/iPhone|iPad|iPod/.test(ua)) return 'iPhone/iPad'
      if (/Android/.test(ua)) return 'Android'
      if (/Windows/.test(ua)) return 'Windows'
      if (/Mac/.test(ua)) return 'Mac'
      if (/Linux/.test(ua)) return 'Linux'
      return 'Unknown'
    }

    return {
      password,
      showPassword,
      rememberMe,
      loading,
      error,
      handleLogin
    }
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
  position: relative;
  overflow: hidden;
}

/* 装饰圆圈 */
.decoration {
  position: absolute;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.circle {
  position: absolute;
  border-radius: 50%;
  opacity: 0.1;
}

.circle1 {
  width: 300px;
  height: 300px;
  background: white;
  top: -150px;
  right: -150px;
  animation: float 6s ease-in-out infinite;
}

.circle2 {
  width: 200px;
  height: 200px;
  background: white;
  bottom: -100px;
  left: -100px;
  animation: float 8s ease-in-out infinite reverse;
}

.circle3 {
  width: 150px;
  height: 150px;
  background: white;
  top: 50%;
  right: 10%;
  animation: float 10s ease-in-out infinite;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(20px);
  }
}

/* 登录框 */
.login-box {
  background: var(--bg-secondary);
  padding: 40px;
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  width: 100%;
  max-width: 400px;
  z-index: 1;
  animation: slideIn 0.5s ease-out;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 头部 */
.login-header {
  text-align: center;
  margin-bottom: 30px;
}

.logo {
  font-size: 48px;
  margin-bottom: 12px;
  display: inline-block;
  animation: bounce 0.6s ease;
}

@keyframes bounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

.login-header h1 {
  font-size: 28px;
  color: var(--text-primary);
  margin: 0 0 8px 0;
  font-weight: 600;
}

.subtitle {
  color: var(--text-tertiary);
  font-size: 14px;
  margin: 0;
}

/* 错误提示 */
.error-message {
  background: rgba(206, 17, 68, 0.15);
  color: #ce1144;
  padding: 12px 16px;
  border-radius: 8px;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  border-left: 4px solid #ce1144;
  animation: shake 0.5s ease;
}

@keyframes shake {
  0%, 100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-5px);
  }
  75% {
    transform: translateX(5px);
  }
}

.error-icon {
  font-size: 18px;
}

/* 加载提示 */
.loading-message {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #667eea;
  font-size: 16px;
  padding: 20px;
}

.spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 3px solid var(--border-color);
  border-top: 3px solid #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

/* 表单 */
.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.password-input-group {
  position: relative;
}

.form-group input[type="password"],
.form-group input[type="text"] {
  width: 100%;
  padding: 12px 16px;
  font-size: 16px;
  border: 2px solid var(--border-color);
  border-radius: 8px;
  transition: all 0.3s ease;
  box-sizing: border-box;
  background: var(--input-bg);
  color: var(--text-primary);
}

.form-group input:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.form-group input:disabled {
  background: var(--bg-tertiary);
  color: var(--text-tertiary);
}

/* 显示/隐藏密码按钮 */
.toggle-password {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  padding: 4px 8px;
  transition: all 0.2s ease;
}

.toggle-password:hover {
  transform: translateY(-50%) scale(1.2);
}

/* 复选框 */
.form-group.checkbox {
  display: flex;
  align-items: center;
  margin-bottom: 24px;
}

.form-group.checkbox input[type="checkbox"] {
  cursor: pointer;
  width: 18px;
  height: 18px;
  margin: 0 8px 0 0;
}

.form-group.checkbox label {
  margin: 0;
  font-weight: 400;
  display: flex;
  align-items: center;
  cursor: pointer;
  font-size: 14px;
}

/* 登录按钮 */
.login-btn {
  width: 100%;
  padding: 14px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  letter-spacing: 2px;
}

.login-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(102, 126, 234, 0.3);
}

.login-btn:active:not(:disabled) {
  transform: translateY(0);
}

.login-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 底部提示 */
.login-footer {
  text-align: center;
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--border-color);
}

.footer-text {
  font-size: 12px;
  color: var(--text-tertiary);
  margin: 0;
}

.footer-text code {
  background: var(--bg-tertiary);
  padding: 2px 6px;
  border-radius: 3px;
  font-family: 'Monaco', 'Courier New', monospace;
  color: #667eea;
}

/* 响应式设计 */
@media (max-width: 600px) {
  .login-container {
    padding: 20px;
  }

  .login-box {
    padding: 30px 20px;
  }

  .logo {
    font-size: 40px;
  }

  .login-header h1 {
    font-size: 24px;
  }
}
</style>
