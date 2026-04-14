<template>
  <div class="settings">
    <div class="settings-container">
      <div class="settings-section">
        <h2>⚙️ 系统设置</h2>
      </div>

      <div class="settings-section">
        <h3>📁 共享文件夹</h3>
        <div class="setting-item">
          <label>当前位置:</label>
          <div class="folder-path">{{ selectedPath || '未设置' }}</div>
        </div>
        <button v-if="isElectron" @click="changePath" class="btn-change">
          📂 更改文件夹
        </button>
        <p class="hint">所有文件将从此位置读取和写入。</p>
      </div>

      <div class="settings-section">
        <h3>🌐 网络设置</h3>
        <div class="setting-item">
          <label>访问地址:</label>
          <code>{{ accessUrl }}</code>
          <button @click="copyUrl" class="btn-copy">📋 复制</button>
        </div>
        <div class="setting-item">
          <label>本地局域网:</label>
          <code>{{ lanUrl }}</code>
        </div>
        <p class="hint">使用这些地址在手机或其他电脑上访问共享系统。</p>

        <!-- 二维码部分 -->
        <div v-if="qrcodeUrl" class="qrcode-section">
          <h4>📲 二维码扫描</h4>
          <div class="qrcode-display">
            <img :src="qrcodeUrl" alt="QR Code" class="qrcode-img">
            <p class="qrcode-hint">用手机扫描二维码快速访问</p>
          </div>
        </div>

        <div class="tunnel-section">
          <h4>☁️ 临时公网隧道</h4>
          <div class="setting-item setting-item-tunnel">
            <label>当前状态:</label>
            <span class="tunnel-status" :class="`status-${tunnelStatusClass}`">
              {{ tunnelStatusLabel }}
            </span>
          </div>

          <div v-if="tunnelInfo.url" class="setting-item setting-item-tunnel">
            <label>临时地址:</label>
            <code>{{ tunnelInfo.url }}</code>
            <button class="btn-copy" :disabled="tunnelActionLoading" @click="copyTunnelUrl">📋 复制</button>
          </div>
          <div v-else class="setting-item setting-item-tunnel">
            <label>映射目标:</label>
            <code>{{ tunnelInfo.targetUrl || accessUrl }}</code>
          </div>

          <div class="theme-selector tunnel-actions">
            <button
              class="theme-btn"
              :disabled="!canControlTunnel || isTunnelStarting || isTunnelStopping || isTunnelRunning || tunnelActionLoading"
              @click="startTunnel"
            >
              🚀 启动隧道
            </button>
            <button
              class="theme-btn"
              :disabled="!canControlTunnel || isTunnelStarting || isTunnelStopping || !isTunnelRunning || tunnelActionLoading"
              @click="stopTunnel"
            >
              🛑 关闭隧道
            </button>
            <button
              class="theme-btn"
              :disabled="!canControlTunnel || tunnelActionLoading"
              @click="refreshTunnelStatus"
            >
              🔄 刷新状态
            </button>
          </div>

          <p v-if="tunnelInfo.error" class="hint hint-error">{{ tunnelInfo.error }}</p>
          <p class="hint">
            {{ canControlTunnel
              ? '隧道通过 cloudflared 后台运行，临时地址会自动更新；退出应用时会自动关闭。'
              : '当前环境不支持临时公网隧道控制（仅 Electron 桌面版可用）。' }}
          </p>
        </div>
      </div>

      <div class="settings-section">
        <h3>📊 系统信息</h3>
        <div class="setting-item">
          <span class="label">应用版本:</span>
          <span class="value">1.0.0</span>
        </div>
        <div class="setting-item">
          <span class="label">运行环境:</span>
          <span class="value">{{ isElectron ? 'Electron (桌面应用)' : '浏览器' }}</span>
        </div>
        <div class="setting-item">
          <span class="label">技术栈:</span>
          <span class="value">Vue 3 + Express + Electron</span>
        </div>
      </div>

      <!-- 显示设置 - 深色/浅色模式 -->
      <div class="settings-section">
        <h3>🌓 显示设置</h3>
        <div class="setting-item">
          <label>主题模式:</label>
          <div class="theme-selector">
            <button 
              class="theme-btn" 
              :class="{ active: theme === 'light' }"
              @click="setTheme('light')"
            >
              ☀️ 浅色
            </button>
            <button 
              class="theme-btn" 
              :class="{ active: theme === 'dark' }"
              @click="setTheme('dark')"
            >
              🌙 深色
            </button>
          </div>
        </div>
        <div class="setting-item">
          <label>界面动画:</label>
          <div class="theme-selector">
            <button
              class="theme-btn"
              :class="{ active: animationMode === 'off' }"
              @click="setAnimationMode('off')"
            >
              ⏹ 关闭
            </button>
            <button
              class="theme-btn"
              :class="{ active: animationMode === 'simple' }"
              @click="setAnimationMode('simple')"
            >
              ◐ 简易
            </button>
            <button
              class="theme-btn"
              :class="{ active: animationMode === 'on' }"
              @click="setAnimationMode('on')"
            >
              ✨ 开启
            </button>
          </div>
        </div>
        <div class="setting-item">
          <label>关闭动画:</label>
          <div class="theme-selector">
            <button
              class="theme-btn"
              :class="{ active: shutdownAnimationEnabled }"
              :disabled="!canControlShutdownAnimation || shutdownAnimationLoading"
              @click="setShutdownAnimationEnabled(true)"
            >
              🎬 开启
            </button>
            <button
              class="theme-btn"
              :class="{ active: !shutdownAnimationEnabled }"
              :disabled="!canControlShutdownAnimation || shutdownAnimationLoading"
              @click="setShutdownAnimationEnabled(false)"
            >
              ⏹ 关闭
            </button>
          </div>
        </div>
        <div class="setting-item setting-item-wallpaper">
          <label>桌面壁纸:</label>
          <div class="wallpaper-actions">
            <button class="btn-change" type="button" @click="triggerWallpaperUpload">
              🖼 上传壁纸
            </button>
            <button
              v-if="hasWallpaper"
              class="btn-clear-wallpaper"
              type="button"
              @click="handleClearWallpaper"
            >
              恢复默认
            </button>
          </div>
        </div>
        <div v-if="hasWallpaper" class="wallpaper-preview-wrap">
          <img :src="wallpaperDataUrl" alt="Wallpaper Preview" class="wallpaper-preview">
        </div>
        <input
          ref="wallpaperInputRef"
          class="wallpaper-input"
          type="file"
          accept="image/*"
          @change="handleWallpaperChange"
        >
        <p class="hint">选择您喜欢的主题模式，设置将自动应用到所有界面</p>
        <p class="hint">动画档位: 关闭(无过渡) / 简易(轻动画) / 开启(完整动画)</p>
        <p class="hint">
          {{ canControlShutdownAnimation
            ? '关闭动画仅在桌面版生效，开启后将先播放系统关闭动画再退出应用。'
            : '当前环境不支持关闭动画开关（仅 Electron 桌面版可用）。' }}
        </p>
        <p class="hint">壁纸显示方式: 按比例缩放并居中裁切，保持原图长宽比</p>
      </div>

      <!-- 安全设置 - 密码修改 -->
      <div class="settings-section">
        <h3>🔐 安全设置</h3>
        <div class="security-content">
          <div class="setting-item">
            <button @click="showChangePasswordDialog = true" class="btn-security">
              🔑 修改密码
            </button>
            <p class="hint">定期修改密码以保护您的账户安全</p>
          </div>
          <div class="setting-item setting-item-logout">
            <button @click="requestLogout" class="btn-logout">
              🚪 退出登录
            </button>
            <p class="hint">退出当前设备会话并返回登录页</p>
          </div>
        </div>
      </div>

      <!-- 密码修改对话框 -->
      <div v-if="showChangePasswordDialog" class="modal-overlay" @click.self="closePasswordDialog">
        <div class="modal-dialog">
          <div class="modal-header">
            <h3>🔑 修改密码</h3>
            <button class="modal-close" @click="closePasswordDialog">✕</button>
          </div>
          
          <div class="modal-body">
            <!-- 原密码 -->
            <div class="form-group">
              <label for="oldPassword">当前密码</label>
              <div class="password-input-group">
                <input
                  :type="showOldPassword ? 'text' : 'password'"
                  id="oldPassword"
                  v-model="passwordForm.oldPassword"
                  placeholder="请输入当前密码"
                />
                <button
                  type="button"
                  class="toggle-password"
                  @click="showOldPassword = !showOldPassword"
                  :title="showOldPassword ? '隐藏' : '显示'"
                >
                  {{ showOldPassword ? '🙈' : '👁️' }}
                </button>
              </div>
            </div>

            <!-- 新密码 -->
            <div class="form-group">
              <label for="newPassword">新密码</label>
              <div class="password-input-group">
                <input
                  :type="showNewPassword ? 'text' : 'password'"
                  id="newPassword"
                  v-model="passwordForm.newPassword"
                  placeholder="请设置新密码（至少6个字符）"
                />
                <button
                  type="button"
                  class="toggle-password"
                  @click="showNewPassword = !showNewPassword"
                  :title="showNewPassword ? '隐藏' : '显示'"
                >
                  {{ showNewPassword ? '🙈' : '👁️' }}
                </button>
              </div>
            </div>

            <!-- 确认密码 -->
            <div class="form-group">
              <label for="confirmPassword">确认新密码</label>
              <div class="password-input-group">
                <input
                  :type="showConfirmPassword ? 'text' : 'password'"
                  id="confirmPassword"
                  v-model="passwordForm.confirmPassword"
                  placeholder="请再次输入新密码"
                />
                <button
                  type="button"
                  class="toggle-password"
                  @click="showConfirmPassword = !showConfirmPassword"
                  :title="showConfirmPassword ? '隐藏' : '显示'"
                >
                  {{ showConfirmPassword ? '🙈' : '👁️' }}
                </button>
              </div>
            </div>

            <!-- 错误信息 -->
            <div v-if="passwordError" class="error-message">
              ⚠️ {{ passwordError }}
            </div>

            <!-- 成功信息 -->
            <div v-if="passwordSuccess" class="success-message">
              ✅ {{ passwordSuccess }}
            </div>
          </div>

          <div class="modal-footer">
            <button @click="closePasswordDialog" class="btn-cancel" :disabled="passwordLoading">
              取消
            </button>
            <button @click="handleChangePassword" class="btn-confirm" :disabled="passwordLoading">
              {{ passwordLoading ? '修改中...' : '确认修改' }}
            </button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3>ℹ️ 使用说明</h3>
        <div class="help-content">
          <h4>主要功能:</h4>
          <ul>
            <li><strong>文件浏览:</strong> 浏览、上传、下载共享文件夹中的文件</li>
            <li><strong>文本编辑:</strong> 直接在浏览器中编辑文本文件</li>
            <li><strong>局域网共享:</strong> 手机可通过输入电脑 IP 地址访问</li>
            <li><strong>实时同步:</strong> 文件更改实时显示在所有连接的设备上</li>
          </ul>

          <h4>手机访问方式:</h4>
          <ol>
            <li>确保手机和电脑在同一局域网内</li>
            <li>在手机浏览器中输入: <code>{{ accessUrl }}</code></li>
            <li>或扫描二维码进行访问</li>
            <li>使用体验与电脑版完全相同</li>
          </ol>

          <h4>文件操作:</h4>
          <ul>
            <li>📤 上传: 点击上传按钮或拖拽文件到指定区域</li>
            <li>💾 编辑: 双击文本文件或点击编辑按钮</li>
            <li>⬇️ 下载: 右键点击下载按钮或使用下载功能</li>
            <li>🗑️ 删除: 点击删除按钮（建议谨慎操作）</li>
          </ul>
        </div>
      </div>

      <div class="settings-section">
        <h3>⚡ 快速提示</h3>
        <div class="tips">
          <div class="tip">
            <strong>💡 提示 1:</strong> 电脑关机后，手机无法访问共享系统，这是设计特性。
          </div>
          <div class="tip">
            <strong>💡 提示 2:</strong> 支持同时连接多个设备，文件更改会实时同步。
          </div>
          <div class="tip">
            <strong>💡 提示 3:</strong> 编辑文本文件时，使用 Ctrl+S (Mac: Cmd+S) 快速保存。
          </div>
          <div class="tip">
            <strong>💡 提示 4:</strong> 建议为不同类型的共享内容创建子文件夹，方便管理。
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { serverAPI, authAPI } from '../api/client.js'
import { useTheme } from '../api/theme.js'
import { useAnimationMode } from '../api/animation.js'
import { useDesktopWallpaper } from '../api/wallpaper.js'
import { notifySuccess, notifyError } from '../api/notification.js'

export default {
  props: {
    selectedPath: String,
    isElectron: Boolean
  },
  emits: ['change-path', 'logout'],
  setup(props, { emit }) {
    const { theme, toggleTheme, setTheme } = useTheme()
    const { animationMode, setAnimationMode } = useAnimationMode()
    const { wallpaperDataUrl, hasWallpaper, uploadDesktopWallpaper, clearDesktopWallpaper } = useDesktopWallpaper()
    const serverInfo = ref(null)
    const qrcodeUrl = ref(null)
    const wallpaperInputRef = ref(null)
    
    // 密码修改状态
    const showChangePasswordDialog = ref(false)
    const passwordForm = ref({
      oldPassword: '',
      newPassword: '',
      confirmPassword: ''
    })
    const showOldPassword = ref(false)
    const showNewPassword = ref(false)
    const showConfirmPassword = ref(false)
    const passwordError = ref('')
    const passwordSuccess = ref('')
    const passwordLoading = ref(false)
    const shutdownAnimationEnabled = ref(false)
    const shutdownAnimationLoading = ref(false)
    const tunnelActionLoading = ref(false)
    const tunnelInfo = ref({
      status: 'idle',
      url: '',
      error: '',
      targetUrl: '',
      pid: null,
      updatedAt: 0
    })
    let removeTunnelStatusListener = null

    const canControlShutdownAnimation = computed(() => {
      if (!props.isElectron) return false
      if (typeof window === 'undefined') return false
      return Boolean(
        window.electron &&
          typeof window.electron.getShutdownAnimationEnabled === 'function' &&
          typeof window.electron.setShutdownAnimationEnabled === 'function'
      )
    })

    const canControlTunnel = computed(() => {
      if (!props.isElectron) return false
      if (typeof window === 'undefined') return false
      return Boolean(
        window.electron &&
          typeof window.electron.getCloudflaredTunnelStatus === 'function' &&
          typeof window.electron.startCloudflaredTunnel === 'function' &&
          typeof window.electron.stopCloudflaredTunnel === 'function'
      )
    })

    const normalizeTunnelInfo = (payload) => {
      const status = String(payload?.status || 'idle').trim() || 'idle'
      return {
        status,
        url: String(payload?.url || '').trim(),
        error: String(payload?.error || '').trim(),
        targetUrl: String(payload?.targetUrl || '').trim(),
        pid: Number(payload?.pid) || null,
        updatedAt: Number(payload?.updatedAt) || Date.now()
      }
    }

    const applyTunnelInfo = (payload) => {
      tunnelInfo.value = normalizeTunnelInfo(payload)
    }

    const isTunnelRunning = computed(() => tunnelInfo.value.status === 'running')
    const isTunnelStarting = computed(() => tunnelInfo.value.status === 'starting')
    const isTunnelStopping = computed(() => tunnelInfo.value.status === 'stopping')

    const tunnelStatusLabel = computed(() => {
      switch (tunnelInfo.value.status) {
        case 'running':
          return '运行中'
        case 'starting':
          return '启动中'
        case 'stopping':
          return '关闭中'
        case 'error':
          return '异常'
        default:
          return '未启动'
      }
    })

    const tunnelStatusClass = computed(() => {
      switch (tunnelInfo.value.status) {
        case 'running':
          return 'running'
        case 'starting':
          return 'starting'
        case 'stopping':
          return 'stopping'
        case 'error':
          return 'error'
        default:
          return 'idle'
      }
    })

    const normalizeHost = (host) => String(host || '').trim().toLowerCase()

    const isInvalidOrLoopbackHost = (host) => {
      const normalized = normalizeHost(host)
      return !normalized || normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1' || normalized === '0.0.0.0'
    }

    const resolvedLanHost = computed(() => {
      const currentHost = window.location.hostname
      if (!isInvalidOrLoopbackHost(currentHost)) {
        return currentHost
      }

      const fallbackHost = serverInfo.value?.ip || import.meta.env.VITE_PREFERRED_LAN_IP || 'localhost'
      const sanitizedFallbackHost = String(fallbackHost || '').trim()
      return sanitizedFallbackHost || 'localhost'
    })

    const resolvedPort = computed(() => {
      const port = Number(serverInfo.value?.port || 3000)
      return Number.isFinite(port) && port > 0 ? port : 3000
    })

    const accessUrl = computed(() => `http://${resolvedLanHost.value}:${resolvedPort.value}`)

    const lanUrl = computed(() => `http://${resolvedLanHost.value}:${resolvedPort.value}`)

    const changePath = async () => {
      if (props.isElectron && window.electron) {
        emit('change-path', null)
      }
    }

    const copyUrl = () => {
      navigator.clipboard.writeText(accessUrl.value).then(() => {
        alert('已复制到剪贴板: ' + accessUrl.value)
      }).catch(() => {
        alert('复制失败，请手动复制: ' + accessUrl.value)
      })
    }

    const copyTunnelUrl = async () => {
      const url = tunnelInfo.value.url
      if (!url) {
        notifyError('复制失败', '当前没有可复制的临时隧道地址')
        return
      }

      try {
        await navigator.clipboard.writeText(url)
        notifySuccess('复制成功', `已复制: ${url}`)
      } catch (error) {
        notifyError('复制失败', '请手动复制临时隧道地址')
      }
    }

    const requestLogout = () => {
      emit('logout')
    }

    const triggerWallpaperUpload = () => {
      wallpaperInputRef.value?.click()
    }

    const handleWallpaperChange = async (event) => {
      const file = event.target?.files?.[0]
      if (!file) return

      if (!file.type.startsWith('image/')) {
        notifyError('上传失败', '请选择图片文件')
        event.target.value = ''
        return
      }

      try {
        await uploadDesktopWallpaper(file)
        notifySuccess('壁纸已更新', '新的桌面壁纸已生效')
      } catch (error) {
        if (error?.response?.status === 404) {
          notifyError('上传失败', '壁纸接口不可用，请重启后端服务后重试')
        } else {
          notifyError('上传失败', error?.response?.data?.error || '壁纸上传失败，请重试')
        }
      }

      event.target.value = ''
    }

    const handleClearWallpaper = async () => {
      try {
        await clearDesktopWallpaper()
        notifySuccess('壁纸已恢复', '已切换回默认系统背景')
      } catch (error) {
        notifyError('恢复失败', error?.response?.data?.error || '恢复默认壁纸失败')
      }
    }

    const loadShutdownAnimationSetting = async () => {
      if (!canControlShutdownAnimation.value) {
        shutdownAnimationEnabled.value = false
        return
      }

      shutdownAnimationLoading.value = true
      try {
        const result = await window.electron.getShutdownAnimationEnabled()
        shutdownAnimationEnabled.value = Boolean(result?.enabled)
      } catch (error) {
        console.warn('读取关闭动画设置失败:', error?.message || error)
      } finally {
        shutdownAnimationLoading.value = false
      }
    }

    const setShutdownAnimationEnabled = async (enabled) => {
      const next = Boolean(enabled)
      if (shutdownAnimationEnabled.value === next) return

      if (!canControlShutdownAnimation.value) {
        notifyError('不可用', '当前环境不支持关闭动画设置')
        return
      }

      shutdownAnimationLoading.value = true
      try {
        const result = await window.electron.setShutdownAnimationEnabled(next)
        shutdownAnimationEnabled.value = Boolean(result?.enabled)
        notifySuccess(
          '设置已保存',
          shutdownAnimationEnabled.value ? '已开启关闭动画' : '已关闭关闭动画'
        )
      } catch (error) {
        notifyError('设置失败', error?.message || '关闭动画设置保存失败')
      } finally {
        shutdownAnimationLoading.value = false
      }
    }

    const refreshTunnelStatus = async () => {
      if (!canControlTunnel.value) {
        applyTunnelInfo({ status: 'idle', url: '', error: '', targetUrl: accessUrl.value })
        return
      }

      try {
        const result = await window.electron.getCloudflaredTunnelStatus()
        applyTunnelInfo(result)
      } catch (error) {
        applyTunnelInfo({
          status: 'error',
          url: '',
          error: error?.message || '读取隧道状态失败',
          targetUrl: accessUrl.value
        })
      }
    }

    const startTunnel = async () => {
      if (!canControlTunnel.value || isTunnelRunning.value || isTunnelStarting.value) {
        return
      }

      tunnelActionLoading.value = true
      try {
        const result = await window.electron.startCloudflaredTunnel()
        applyTunnelInfo(result)
        notifySuccess('隧道任务已发送', 'cloudflared 正在后台启动，请稍候查看状态。')
      } catch (error) {
        notifyError('启动失败', error?.message || 'cloudflared 隧道启动失败')
        await refreshTunnelStatus()
      } finally {
        tunnelActionLoading.value = false
      }
    }

    const stopTunnel = async () => {
      if (!canControlTunnel.value || isTunnelStopping.value || !isTunnelRunning.value) {
        return
      }

      tunnelActionLoading.value = true
      try {
        const result = await window.electron.stopCloudflaredTunnel()
        applyTunnelInfo(result)
        notifySuccess('隧道已关闭', '临时公网访问已停止。')
      } catch (error) {
        notifyError('关闭失败', error?.message || 'cloudflared 隧道关闭失败')
        await refreshTunnelStatus()
      } finally {
        tunnelActionLoading.value = false
      }
    }

    /**
     * 处理密码修改
     */
    const handleChangePassword = async () => {
      passwordError.value = ''
      passwordSuccess.value = ''

      // 验证输入
      if (!passwordForm.value.oldPassword) {
        passwordError.value = '请输入当前密码'
        return
      }

      if (!passwordForm.value.newPassword) {
        passwordError.value = '请输入新密码'
        return
      }

      if (passwordForm.value.newPassword.length < 6) {
        passwordError.value = '新密码必须至少6个字符'
        return
      }

      if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
        passwordError.value = '新密码与确认密码不一致'
        return
      }

      if (passwordForm.value.oldPassword === passwordForm.value.newPassword) {
        passwordError.value = '新密码不能与当前密码相同'
        return
      }

      passwordLoading.value = true

      try {
        const res = await authAPI.changePassword(
          passwordForm.value.oldPassword,
          passwordForm.value.newPassword,
          passwordForm.value.confirmPassword
        )

        passwordSuccess.value = res.data.message || '密码修改成功！'
        console.log('✅ 密码已修改')

        // 2秒后关闭对话框
        setTimeout(() => {
          closePasswordDialog()
        }, 2000)
      } catch (error) {
        const errorMsg = error.response?.data?.error || error.message
        passwordError.value = errorMsg || '密码修改失败，请重试'
        console.error('❌ 密码修改失败:', errorMsg)
      } finally {
        passwordLoading.value = false
      }
    }

    /**
     * 关闭密码修改对话框
     */
    const closePasswordDialog = () => {
      showChangePasswordDialog.value = false
      // 重置表单
      passwordForm.value = {
        oldPassword: '',
        newPassword: '',
        confirmPassword: ''
      }
      showOldPassword.value = false
      showNewPassword.value = false
      showConfirmPassword.value = false
      passwordError.value = ''
      passwordSuccess.value = ''
    }

    // 获取服务器信息
    onMounted(async () => {
      await loadShutdownAnimationSetting()
      await refreshTunnelStatus()

      if (canControlTunnel.value && typeof window.electron.onCloudflaredTunnelStatus === 'function') {
        removeTunnelStatusListener = window.electron.onCloudflaredTunnelStatus((payload) => {
          applyTunnelInfo(payload)
        })
      }

      try {
        if (props.isElectron && window.electron) {
          serverInfo.value = await window.electron.getServerInfo()
        } else {
          const res = await serverAPI.getInfo()
          serverInfo.value = res.data
        }

        // 生成二维码 - 统一指向 3000 入口（由后端静态页或开发代理承接）
        const baseUrl = accessUrl.value
        
        console.log(`[Settings QR Init] 浏览器地址 = ${window.location.href}`)
        console.log(`[Settings QR Init] 手机入口地址 = ${baseUrl}`)
        
        try {
          // 调用后端API生成包含token的QR码（这样扫码就能自动登录）
          const res = await authAPI.getQRCode(baseUrl)
          qrcodeUrl.value = res.data.qrCodeUrl
          console.log(`[Settings QR] ✅ 生成QR码指向: ${baseUrl}（包含token）`)
        } catch (qrError) {
          console.warn('[Settings QR] ⚠️ 后端QR码生成失败，已禁用外部二维码降级:', qrError.message)
          qrcodeUrl.value = null
        }
      } catch (error) {
        console.error('获取服务器信息失败:', error)
      }
    })

    onBeforeUnmount(() => {
      if (typeof removeTunnelStatusListener === 'function') {
        removeTunnelStatusListener()
        removeTunnelStatusListener = null
      }
    })

    return {
      serverInfo,
      accessUrl,
      lanUrl,
      qrcodeUrl,
      changePath,
      copyUrl,
      copyTunnelUrl,
      requestLogout,
      triggerWallpaperUpload,
      handleWallpaperChange,
      handleClearWallpaper,
      wallpaperDataUrl,
      hasWallpaper,
      wallpaperInputRef,
      // 主题设置
      theme,
      toggleTheme,
      setTheme,
      animationMode,
      setAnimationMode,
      shutdownAnimationEnabled,
      shutdownAnimationLoading,
      canControlShutdownAnimation,
      setShutdownAnimationEnabled,
      tunnelInfo,
      tunnelActionLoading,
      canControlTunnel,
      isTunnelRunning,
      isTunnelStarting,
      isTunnelStopping,
      tunnelStatusLabel,
      tunnelStatusClass,
      refreshTunnelStatus,
      startTunnel,
      stopTunnel,
      // 密码修改
      showChangePasswordDialog,
      passwordForm,
      showOldPassword,
      showNewPassword,
      showConfirmPassword,
      passwordError,
      passwordSuccess,
      passwordLoading,
      handleChangePassword,
      closePasswordDialog
    }
  }
}
</script>

<style scoped>
.settings {
  height: 100%;
  overflow-y: auto;
  background-color: var(--bg-primary);
  padding: 0;
}

.settings-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.settings-section {
  background-color: var(--bg-secondary);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: 0 1px 3px var(--shadow-color);
}

.settings-section h2 {
  margin: 0 0 16px 0;
  font-size: 24px;
  color: var(--text-primary);
}

.settings-section h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
  color: #667eea;
  border-bottom: 2px solid var(--border-color);
  padding-bottom: 8px;
}

.settings-section h4 {
  margin: 12px 0 8px 0;
  font-size: 13px;
  color: var(--text-primary);
}

.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
}

.setting-item label,
.label {
  font-weight: 500;
  color: var(--text-secondary);
  min-width: 100px;
}

.folder-path,
code {
  flex: 1;
  padding: 8px 12px;
  background-color: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 12px;
  color: var(--text-primary);
  word-break: break-all;
}

code {
  background-color: #fff3cd;
  border: 1px solid #ffc107;
  color: #856404;
}

.btn-change,
.btn-copy {
  padding: 6px 12px;
  background-color: #667eea;
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s ease;
}

.btn-change:hover,
.btn-copy:hover {
  background-color: #5568d3;
}

.hint {
  margin: 8px 0 0 0;
  font-size: 12px;
  color: var(--text-tertiary);
  font-style: italic;
}

.value {
  flex: 1;
  color: var(--text-primary);
}

.help-content ul,
.help-content ol {
  margin: 8px 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.6;
}

.help-content li {
  margin-bottom: 6px;
}

.tips {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip {
  padding: 12px;
  background-color: var(--bg-highlight-subtle);
  border-left: 3px solid #667eea;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.6;
}

.tip strong {
  color: #667eea;
}

/* 二维码样式 */
.qrcode-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}

.qrcode-section h4 {
  margin-top: 0;
}

.qrcode-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  border: 1px solid var(--border-color);
}

.qrcode-img {
  width: 180px;
  height: 180px;
  border: 2px solid #667eea;
  border-radius: 8px;
  padding: 8px;
  background-color: var(--bg-secondary);
}

.qrcode-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
}

.tunnel-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}

.setting-item-tunnel {
  align-items: center;
}

.tunnel-actions {
  margin-top: 10px;
}

.tunnel-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 78px;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid transparent;
}

.tunnel-status.status-idle {
  color: #475569;
  background: rgba(148, 163, 184, 0.16);
  border-color: rgba(100, 116, 139, 0.4);
}

.tunnel-status.status-starting,
.tunnel-status.status-stopping {
  color: #92400e;
  background: rgba(251, 191, 36, 0.18);
  border-color: rgba(245, 158, 11, 0.52);
}

.tunnel-status.status-running {
  color: #065f46;
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(5, 150, 105, 0.5);
}

.tunnel-status.status-error {
  color: #991b1b;
  background: rgba(248, 113, 113, 0.18);
  border-color: rgba(220, 38, 38, 0.5);
}

.hint-error {
  color: #dc2626;
  font-style: normal;
}

/* 密码修改按钮 */
.btn-security {
  padding: 10px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-security:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-security:active {
  transform: translateY(0);
}

.setting-item-logout {
  margin-top: 6px;
}

.btn-logout {
  padding: 10px 20px;
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-logout:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(220, 38, 38, 0.35);
}

/* 模态框样式 */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-dialog {
  background: var(--modal-background);
  color: var(--text-primary);
  border-radius: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  border: 1px solid var(--border-color);
  width: 90%;
  max-width: 400px;
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid var(--border-color);
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.modal-header h3 {
  margin: 0;
  font-size: 18px;
  border: none;
  color: white;
}

.modal-close {
  background: none;
  border: none;
  font-size: 24px;
  color: white;
  cursor: pointer;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background-color 0.3s ease;
}

.modal-close:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.modal-body {
  padding: 20px;
}

.modal-footer {
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
}

.form-group {
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
}

.form-group label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.password-input-group {
  display: flex;
  align-items: center;
  position: relative;
}

.password-input-group input {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid var(--input-border);
  border-radius: 6px;
  font-size: 14px;
  background-color: var(--input-bg);
  color: var(--text-primary);
  outline: none;
  transition: border-color 0.3s ease;
}

.password-input-group input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.toggle-password {
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  color: var(--text-tertiary);
  transition: color 0.2s ease;
}

.toggle-password:hover {
  color: var(--text-primary);
}

.error-message {
  padding: 12px;
  background-color: #ffebee;
  border-left: 3px solid #f44336;
  border-radius: 4px;
  color: #d32f2f;
  font-size: 13px;
  margin-bottom: 12px;
}

.success-message {
  padding: 12px;
  background-color: #e8f5e9;
  border-left: 3px solid #4caf50;
  border-radius: 4px;
  color: #388e3c;
  font-size: 13px;
  margin-bottom: 12px;
}

.btn-cancel,
.btn-confirm {
  flex: 1;
  padding: 10px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-cancel {
  background-color: var(--bg-tertiary);
  color: var(--text-secondary);
  border: 1px solid var(--border-color);
}

.btn-cancel:hover:not(:disabled) {
  background-color: var(--bg-secondary);
}

.btn-confirm {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.btn-confirm:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.btn-cancel:disabled,
.btn-confirm:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 主题选择器 */
.theme-selector {
  display: flex;
  gap: 12px;
  margin: 8px 0;
}

.theme-btn {
  flex: 1;
  padding: 12px 16px;
  border: 2px solid var(--border-color);
  border-radius: 8px;
  background-color: var(--bg-secondary);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.theme-btn:hover {
  border-color: #667eea;
  background-color: var(--bg-tertiary);
}

.theme-btn.active {
  border-color: #667eea;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.theme-btn:disabled {
  opacity: 0.52;
  cursor: not-allowed;
  box-shadow: none;
}

.theme-btn:disabled:hover {
  border-color: var(--border-color);
  background-color: var(--bg-secondary);
}

.setting-item-wallpaper {
  align-items: flex-start;
}

.wallpaper-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-clear-wallpaper {
  padding: 6px 12px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--bg-secondary);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s ease;
}

.btn-clear-wallpaper:hover {
  border-color: #9ca3af;
  background: var(--bg-tertiary);
}

.wallpaper-preview-wrap {
  margin-top: 6px;
  margin-bottom: 10px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 8px;
  background: var(--bg-highlight-subtle);
}

.wallpaper-preview {
  display: block;
  width: 100%;
  max-width: 360px;
  height: 116px;
  object-fit: cover;
  object-position: center;
  border-radius: 6px;
  border: 1px solid var(--border-color);
}

.wallpaper-input {
  display: none;
}

/* 支持深色模式的样式 */
:global(:root.dark-mode) .settings {
  background-color: var(--bg-primary);
}

:global(:root.dark-mode) .settings-section {
  background-color: var(--bg-secondary);
  box-shadow: 0 1px 3px var(--shadow-color);
}

:global(:root.dark-mode) .settings-section h2,
:global(:root.dark-mode) .settings-section h3,
:global(:root.dark-mode) .settings-section h4 {
  color: var(--text-primary);
}

:global(:root.dark-mode) .setting-item label,
:global(:root.dark-mode) .label {
  color: var(--text-secondary);
}

:global(:root.dark-mode) .folder-path,
:global(:root.dark-mode) code {
  background-color: var(--bg-tertiary);
  border-color: var(--border-color);
  color: var(--text-primary);
}

:global(:root.dark-mode) .theme-btn {
  background-color: var(--bg-secondary);
  border-color: var(--border-color);
  color: var(--text-primary);
}

:global(:root.dark-mode) .theme-btn:hover {
  border-color: #667eea;
  background-color: rgba(102, 126, 234, 0.1);
}

:global(:root.dark-mode) .btn-clear-wallpaper {
  background-color: var(--bg-secondary);
  color: var(--text-primary);
  border-color: var(--border-color);
}

:global(:root.dark-mode) .btn-clear-wallpaper:hover {
  border-color: #667eea;
  background-color: rgba(102, 126, 234, 0.12);
}

:global(:root.dark-mode) .wallpaper-preview-wrap {
  background-color: var(--bg-tertiary);
  border-color: var(--border-color);
}

:global(:root.dark-mode) .wallpaper-preview {
  border-color: var(--border-color);
}

:global(:root.dark-mode) .hint {
  color: var(--text-tertiary);
}

:global(:root.dark-mode) .modal-overlay {
  background-color: rgba(0, 0, 0, 0.7);
}

:global(:root.dark-mode) .modal-dialog {
  background: var(--bg-secondary);
  color: var(--text-primary);
}

:global(:root.dark-mode) .modal-body {
  background-color: var(--bg-secondary);
}

:global(:root.dark-mode) .modal-footer {
  background-color: var(--bg-tertiary);
  border-color: var(--border-color);
}

:global(:root.dark-mode) .modal-close:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

:global(:root.dark-mode) .password-input-group input {
  background-color: var(--input-bg);
  border-color: var(--input-border);
  color: var(--text-primary);
}

:global(:root.dark-mode) .password-input-group input:focus {
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.2);
}

:global(:root.dark-mode) .btn-cancel {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

:global(:root.dark-mode) .btn-cancel:hover:not(:disabled) {
  background-color: var(--bg-secondary);
  border-color: #667eea;
}

:global(:root.dark-mode) .qrcode-display {
  background-color: var(--bg-tertiary);
  border-color: var(--border-color);
}

:global(:root.dark-mode) .tunnel-status.status-idle {
  color: #cbd5e1;
  background: rgba(148, 163, 184, 0.2);
  border-color: rgba(148, 163, 184, 0.45);
}

:global(:root.dark-mode) .tunnel-status.status-starting,
:global(:root.dark-mode) .tunnel-status.status-stopping {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(251, 191, 36, 0.45);
}

:global(:root.dark-mode) .tunnel-status.status-running {
  color: #34d399;
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.45);
}

:global(:root.dark-mode) .tunnel-status.status-error {
  color: #fca5a5;
  background: rgba(248, 113, 113, 0.22);
  border-color: rgba(252, 165, 165, 0.45);
}

:global(:root.dark-mode) .hint-error {
  color: #fca5a5;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .settings-container {
    padding: 12px;
  }

  .settings-section {
    padding: 12px;
    margin-bottom: 12px;
  }

  .setting-item {
    flex-direction: column;
    align-items: flex-start;
  }

  .setting-item label,
  .label {
    min-width: auto;
  }

  .folder-path,
  code {
    width: 100%;
  }
}
</style>
