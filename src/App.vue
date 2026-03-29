<template>
  <!-- 未登录状态 - 显示登录页面 -->
  <div v-if="!isLoggedIn" class="app-wrapper">
    <LoginPage @login="handleLogin" />
  </div>

  <!-- 已登录状态 - 显示应用主界面 -->
  <div v-else class="app-container">
    <NotificationSystem ref="notificationSystemRef" />
    <ConfirmDialog ref="confirmDialogRef" />

    <!-- 顶部英雄区 + 控件 -->
    <header class="hero">
      <div class="hero-left">
        <div class="logo-pill">WS</div>
        <div>
          <p class="eyebrow">WebOS Share</p>
          <h1 class="headline">你的局域网工作台</h1>
          <p class="subhead">即时同步 · 多设备 · 文件协作</p>
        </div>
      </div>
      <div class="hero-right">
        <div class="pill" v-if="serverInfo">
          🌐 {{ serverInfo.hostname }} | {{ actualAccessHost }}:{{ accessPort }}
        </div>
        <div class="hero-actions">
          <button class="ghost" @click="selectFolder" v-if="isElectron">📂 选择文件夹</button>
          <button class="solid" @click="handleLogout" title="登出账户">🚪 登出</button>
        </div>
      </div>
    </header>

    <!-- 顶部多标签栏 -->
    <TabBar />

    <div class="workspace">
      <!-- 桌面磁贴 -->
      <section v-if="activeTab?.type === 'desktop'" class="desktop">
        <div class="tile-grid">
          <button class="tile tile-primary" @click="openFilesTab">
            <span class="tile-icon">📁</span>
            <div class="tile-text">
              <strong>文件浏览</strong>
              <small>浏览、上传、删除</small>
            </div>
          </button>
          <button class="tile" @click="openEditorTab()">
            <span class="tile-icon">✏️</span>
            <div class="tile-text">
              <strong>文本编辑</strong>
              <small>多文件并行编辑</small>
            </div>
          </button>
          <button class="tile" @click="openSearchTab">
            <span class="tile-icon">🔍</span>
            <div class="tile-text">
              <strong>文件搜索</strong>
              <small>快速检索内容</small>
            </div>
          </button>
          <button class="tile" @click="openDevicesTab">
            <span class="tile-icon">🌐</span>
            <div class="tile-text">
              <strong>设备管理</strong>
              <small>查看在线设备</small>
            </div>
          </button>
          <button class="tile" @click="openSettingsTab">
            <span class="tile-icon">⚙️</span>
            <div class="tile-text">
              <strong>系统设置</strong>
              <small>路径与偏好</small>
            </div>
          </button>
          <button class="tile" @click="openTaskflowTab">
            <span class="tile-icon">📅</span>
            <div class="tile-text">
              <strong>任务日历</strong>
              <small>日程与修炼管理</small>
            </div>
          </button>
        </div>

        <div v-if="isElectron && qrcodeUrl" class="qr-card">
          <img :src="qrcodeUrl" alt="QR Code" class="qrcode-img">
          <div class="qr-text">
            <p class="qr-title">手机扫码即连</p>
            <p class="qr-sub">同网段设备可直接打开</p>
          </div>
        </div>
      </section>

      <!-- 文件浏览 -->
      <section v-else-if="activeTab?.type === 'files'" class="pane">
        <FileExplorer 
          :path="currentPath" 
          @navigate="navigatePath"
          @open-file="openFile"
          @delete-item="deleteItem"
          @preview-file="startFilePreview"
        />
      </section>

      <!-- 搜索 -->
      <section v-else-if="activeTab?.type === 'search'" class="pane">
        <SearchPage 
          @navigate="(p) => { navigatePath(p); openFilesTab(); }"
          @open-file="openFile"
          @preview-file="startFilePreview"
        />
      </section>

      <!-- 设备管理 -->
      <section v-else-if="activeTab?.type === 'devices'" class="pane">
        <DeviceManager />
      </section>

      <!-- 设置 -->
      <section v-else-if="activeTab?.type === 'settings'" class="pane">
        <Settings 
          :selected-path="selectedPath"
          :is-electron="isElectron"
          @change-path="changeFolder"
        />
      </section>

      <!-- 任务日历 -->
      <section v-else-if="activeTab?.type === 'taskflow'" class="pane">
        <TaskFlowApp />
      </section>

      <!-- 编辑器 -->
      <section v-else-if="activeTab?.type === 'editor'" class="pane">
        <FileEditor 
          v-if="currentEditorSession"
          :file-path="currentEditorSession.filePath"
          :file-content="currentEditorSession.content"
          @save="saveFile"
          @close="closeEditorTab"
        />
        <div class="empty-state" v-else>
          <p>从文件浏览或搜索中打开一个文件即可编辑</p>
        </div>
      </section>
    </div>

    <!-- 文件预览弹窗 -->
    <div v-if="previewFile" class="preview-modal">
      <FilePreview 
        :file-path="previewFile.path"
        :file-name="previewFile.name"
        :file-size="formatFileSize(previewFile.size)"
        @close="closeFilePreview"
      />
    </div>

    <!-- 任务提醒弹窗 -->
    <div v-if="taskReminder" class="reminder-modal">
      <div class="reminder-backdrop"></div>
      <div class="reminder-card">
        <h3 class="reminder-title">任务提醒</h3>
        <p class="reminder-text"><strong>{{ taskReminder.name }}</strong></p>
        <p class="reminder-meta">截止时间：{{ taskReminder.date }} {{ taskReminder.time }}</p>
        <div class="reminder-actions">
          <button class="btn-secondary" @click="closeTaskReminder">知道了</button>
          <button class="btn-primary" @click="() => { openTaskflowTab(); closeTaskReminder(); }">
            打开任务日历
          </button>
        </div>
      </div>
    </div>

    <!-- 状态栏 -->
    <footer class="status-bar">
      <span>{{ statusMessage }}</span>
      <span v-if="lastModified">最后修改: {{ lastModified }}</span>
    </footer>
  </div>
</template>

<script>
import { ref, onMounted, computed, reactive, watch, onBeforeUnmount } from 'vue'
import LoginPage from './views/LoginPage.vue'
import FileExplorer from './components/FileExplorer.vue'
import FileEditor from './components/FileEditor.vue'
import FilePreview from './components/FilePreview.vue'
import NotificationSystem from './components/NotificationSystem.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import DeviceManager from './components/DeviceManager.vue'
import SearchPage from './components/SearchPage.vue'
import Settings from './components/Settings.vue'
import TaskFlowApp from './components/TaskFlowApp.vue'
import TabBar from './components/TabBar.vue'
import { useTabStore } from './stores/tabStore.js'
import { fileAPI, serverAPI, authAPI, getToken, clearToken } from './api/client.js'
import { setNotificationRef, notifySuccess, notifyError, notify } from './api/notification.js'
import { setDialogRef } from './api/dialog.js'
import { initWebSocket, disconnectWebSocket, startWatching } from './api/websocket.js'
import { initTheme } from './api/theme.js'

export default {
  components: {
    LoginPage,
    FileExplorer,
    FileEditor,
    FilePreview,
    NotificationSystem,
    ConfirmDialog,
    DeviceManager,
    SearchPage,
    Settings,
    TaskFlowApp,
    TabBar
  },
  setup() {
    const tabStore = useTabStore()

    const isLoggedIn = ref(false)
    const currentPath = ref('/')
    const statusMessage = ref('就绪')
    const lastModified = ref(null)
    const serverInfo = ref(null)
    const selectedPath = ref(null)
    const isElectron = ref(false)
    const qrcodeUrl = ref(null)
    const previewFile = ref(null)
    const taskReminder = ref(null)
    const notificationSystemRef = ref(null)
    const confirmDialogRef = ref(null)
    const editorSessions = reactive({})

    const activeTab = computed(() => tabStore.activeTab)
    const currentEditorSession = computed(() => {
      const tab = activeTab.value
      if (!tab || tab.type !== 'editor') return null
      return editorSessions[tab.id] || (tab.meta?.filePath ? { filePath: tab.meta.filePath, content: '' } : null)
    })

    watch(
      () => tabStore.tabs.map((t) => t.id),
      (newIds, oldIds = []) => {
        const removed = oldIds.filter((id) => !newIds.includes(id))
        removed.forEach((id) => delete editorSessions[id])
      }
    )

    const pickHost = () => {
      const host = window.location.hostname
      const preferredHost = import.meta.env.VITE_PREFERRED_LAN_IP || '192.168.1.195'
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        return preferredHost
      }
      return host
    }

    let reminderTimer = null

    const DATA_FILE_PATH = '/taskflow-data.json'

    const startTaskReminderWatcher = () => {
      if (reminderTimer) {
        clearInterval(reminderTimer)
      }

      const checkOnce = async () => {
        try {
          const res = await fileAPI.readFile(DATA_FILE_PATH)
          const text = res.data?.content ?? res.content
          const state = JSON.parse(text || '{}')
          const tasks = state.tasks || {}
          const now = new Date()

          let found = null

          Object.values(tasks).forEach((list) => {
            ;(list || []).forEach((t) => {
              if (!t || !t.remindEnabled || !t.remindTime || t.reminded || t.completed) return
              const dateStr = t.date
              if (!dateStr) return
              const remindStr = `${dateStr}T${t.remindTime}`
              const remindAt = new Date(remindStr)
              if (Number.isNaN(remindAt.getTime())) return
              if (remindAt <= now && !found) {
                found = { id: t.id, name: t.name, date: dateStr, time: t.remindTime }
                t.reminded = true
              }
            })
          })

          if (found) {
            await fileAPI.writeFile(DATA_FILE_PATH, JSON.stringify(state, null, 2))
            taskReminder.value = found
          }
        } catch (error) {
          // 文件不存在或解析失败时静默忽略
        }
      }

      checkOnce()
      reminderTimer = setInterval(checkOnce, 60 * 1000)
    }

    onMounted(async () => {
      // 初始化主题系统
      initTheme()

      if (notificationSystemRef.value) {
        setNotificationRef(notificationSystemRef.value)
      }
      if (confirmDialogRef.value) {
        setDialogRef(confirmDialogRef.value)
      }

      const token = getToken()
      if (token) {
        try {
          await authAPI.verifyToken()
          isLoggedIn.value = true
        } catch (error) {
          clearToken()
          isLoggedIn.value = false
          return
        }
      }

      if (!isLoggedIn.value) return

      isElectron.value = !!window.electron

      if (isElectron.value) {
        try {
          serverInfo.value = await window.electron.getServerInfo()
          selectedPath.value = await window.electron.getSelectedPath()

          const actualHost = pickHost()
          const port = import.meta.env.DEV ? 5173 : serverInfo.value?.port || 3000
          const baseUrl = `http://${actualHost}:${port}`

          try {
            const res = await authAPI.getQRCode(baseUrl)
            qrcodeUrl.value = res.data.qrCodeUrl
          } catch (qrError) {
            qrcodeUrl.value = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(baseUrl)}`
          }
        } catch (error) {
          console.error('获取服务器信息失败:', error)
        }
      } else {
        try {
          const res = await serverAPI.getInfo()
          serverInfo.value = res.data
        } catch (error) {
          console.error('获取服务器信息失败:', error)
        }
      }

      try {
        initWebSocket()
        startWatching()
      } catch (error) {
        console.warn('⚠️ WebSocket 初始化失败:', error.message)
      }

      window.addEventListener('logout', () => {
        isLoggedIn.value = false
        disconnectWebSocket()
      })

      // 启动任务提醒轮询
      startTaskReminderWatcher()
    })

    onBeforeUnmount(() => {
      if (reminderTimer) {
        clearInterval(reminderTimer)
        reminderTimer = null
      }
      // 事件监听已移至 NotificationSystem，无需在此清理
    })

    const selectFolder = async () => {
      if (isElectron.value && window.electron) {
        await window.electron.getServerInfo()
      }
    }

    const navigatePath = (path) => {
      currentPath.value = path
    }

    const openFilesTab = () => {
      tabStore.openFileTab('文件浏览')
    }

    const openSearchTab = () => {
      tabStore.openSearchTab('搜索')
    }

    const openDevicesTab = () => {
      tabStore.openDeviceTab('设备管理')
    }

    const openSettingsTab = () => {
      tabStore.openSettingsTab('系统设置')
    }

    const openTaskflowTab = () => {
      tabStore.openTaskflowTab('任务日历')
    }

    const openEditorTab = (filePath = '', name = '新编辑器') => {
      const tabId = tabStore.openEditorTab(filePath, name)
      if (!editorSessions[tabId]) {
        editorSessions[tabId] = { filePath, content: '' }
      }
    }

    const openFile = async (filePath) => {
      try {
        const res = await fileAPI.readFile(filePath)
        const tabId = tabStore.openEditorTab(filePath)
        editorSessions[tabId] = { filePath, content: res.data.content }
        tabStore.activateTab(tabId)
        statusMessage.value = `✅ 已打开: ${filePath}`
      } catch (error) {
        statusMessage.value = `❌ 打开文件失败: ${error.message}`
        notifyError('打开文件失败', error.message)
      }
    }

    const saveFile = async (content) => {
      const tab = activeTab.value
      if (!tab || tab.type !== 'editor') return
      const session = editorSessions[tab.id]
      const targetPath = session?.filePath
      if (!targetPath) {
        notifyError('保存失败', '未指定文件路径')
        return
      }
      try {
        await fileAPI.writeFile(targetPath, content)
        editorSessions[tab.id] = { ...session, content }
        statusMessage.value = `✅ 已保存: ${targetPath}`
        lastModified.value = new Date().toLocaleTimeString()
        notifySuccess('保存成功', `文件已保存到 ${targetPath}`)
      } catch (error) {
        statusMessage.value = `❌ 保存文件失败: ${error.message}`
        notifyError('保存失败', error.message)
      }
    }

    const deleteItem = async (path) => {
      const itemName = path.split('/').pop() || path
      const { confirmDelete } = await import('./api/dialog.js')
      
      const confirmed = await confirmDelete(itemName)
      if (confirmed) {
        try {
          await fileAPI.deleteItem(path)
          statusMessage.value = `✅ 已删除: ${path}`
          lastModified.value = new Date().toLocaleTimeString()
          notifySuccess('删除成功', `"${itemName}" 已删除`)
          setTimeout(() => navigatePath(currentPath.value), 300)
        } catch (error) {
          statusMessage.value = `❌ 删除失败: ${error.message}`
          notifyError('删除失败', error.message)
        }
      }
    }

    const changeFolder = async (newPath) => {
      if (isElectron.value && window.electron) {
        window.electron.setSelectedPath(newPath)
      }
      selectedPath.value = newPath
    }

    const startFilePreview = (fileData) => {
      previewFile.value = fileData
    }

    const closeFilePreview = () => {
      previewFile.value = null
    }

    const closeTaskReminder = () => {
      taskReminder.value = null
    }

    const formatFileSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    const handleLogin = async () => {
      isLoggedIn.value = true
      // 登录成功后立即初始化 WebSocket，保证设备列表和通知正常工作
      try {
        initWebSocket()
        startWatching()
      } catch (error) {
        console.warn('⚠️ 登录后 WebSocket 初始化失败:', error.message)
      }
      // 依靠 Vue 响应式系统切换界面，避免二维码登录时URL参数导致的重复刷新问题
    }

    const handleLogout = async () => {
      try {
        await authAPI.logout()
      } catch (error) {
        console.warn('登出接口调用失败', error.message)
      } finally {
        clearToken()
        isLoggedIn.value = false
        currentPath.value = '/'
        tabStore.activateTab('desktop')
        
        // 强制刷新页面，确保所有状态完全清除
        setTimeout(() => {
          window.location.reload()
        }, 300)
      }
    }

    const closeEditorTab = () => {
      const tab = activeTab.value
      if (tab?.type === 'editor') {
        delete editorSessions[tab.id]
        tabStore.closeTab(tab.id)
      }
    }

    const accessPort = computed(() => {
      return import.meta.env.DEV ? 5173 : serverInfo.value?.port || 3000
    })

    const actualAccessHost = computed(() => pickHost())

    return {
      // state
      isLoggedIn,
      currentPath,
      statusMessage,
      lastModified,
      serverInfo,
      selectedPath,
      isElectron,
      qrcodeUrl,
      previewFile,
      taskReminder,
      notificationSystemRef,
      activeTab,
      currentEditorSession,
      // actions
      selectFolder,
      navigatePath,
      openFilesTab,
      openSearchTab,
      openDevicesTab,
      openSettingsTab,
      openTaskflowTab,
      openEditorTab,
      openFile,
      saveFile,
      deleteItem,
      changeFolder,
      startFilePreview,
      closeFilePreview,
      closeTaskReminder,
      formatFileSize,
      handleLogin,
      handleLogout,
      closeEditorTab,
      accessPort,
      actualAccessHost
    }
  }
}
</script>

<style scoped>
.app-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: radial-gradient(circle at 20% 20%, rgba(0, 120, 215, 0.08), transparent 35%),
    radial-gradient(circle at 80% 0%, rgba(118, 75, 162, 0.12), transparent 32%),
    var(--background);
  color: var(--text-color);
  padding: 12px 12px 0;
  gap: 10px;
}

.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(135deg, #0063b1 0%, #0099e5 35%, #764ba2 100%);
  color: #fff;
  border-radius: 14px;
  padding: 16px 20px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.18);
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.logo-pill {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.16);
  display: grid;
  place-items: center;
  font-weight: 700;
  letter-spacing: 0.6px;
}

.eyebrow {
  margin: 0;
  font-size: 12px;
  opacity: 0.85;
}

.headline {
  margin: 2px 0 4px;
  font-size: 22px;
  letter-spacing: 0.2px;
}

.subhead {
  margin: 0;
  opacity: 0.88;
  font-size: 13px;
}

.hero-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.pill {
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  font-size: 13px;
  backdrop-filter: blur(6px);
}

.hero-actions {
  display: flex;
  gap: 8px;
}

.hero-actions button {
  border: none;
  cursor: pointer;
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13px;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.hero-actions button:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.18);
}

.hero-actions .ghost {
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
}

.hero-actions .solid {
  background: #ffd166;
  color: #1b1b1b;
}

.workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 4px 10px;
}

.desktop {
  display: grid;
  grid-template-columns: 3fr 1fr;
  gap: 14px;
  align-items: start;
}

.tile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.tile {
  position: relative;
  border: none;
  border-radius: 12px;
  padding: 16px;
  background: var(--tile-background);
  color: var(--text-color);
  text-align: left;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.12);
  transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
  overflow: hidden;
  cursor: pointer;
}

.tile::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.08), transparent 55%);
  pointer-events: none;
}

.tile:hover {
  transform: translateY(-3px);
  box-shadow: 0 18px 30px rgba(0, 0, 0, 0.18);
  background: var(--tile-hover-background);
}

.tile-primary {
  background: linear-gradient(135deg, #0083ff, #00c9ff);
  color: #fff;
}

.tile-icon {
  font-size: 22px;
  margin-bottom: 8px;
  display: inline-flex;
}

.tile-text strong {
  display: block;
  font-size: 15px;
  margin-bottom: 4px;
}

.tile-text small {
  opacity: 0.72;
  font-size: 12px;
}

.qr-card {
  background: var(--tab-active-background);
  border-radius: 12px;
  padding: 12px;
  border: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
}

.qrcode-img {
  width: 140px;
  height: 140px;
  border-radius: 10px;
  border: 2px solid var(--accent-color);
  padding: 6px;
  background: var(--background);
}

.qr-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qr-title {
  margin: 0;
  font-weight: 700;
}

.qr-sub {
  margin: 0;
  color: var(--text-muted);
  font-size: 12px;
}

.pane {
  background: var(--tab-active-background);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 8px;
  height: calc(100vh - 210px);
  overflow: hidden;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.12);
}

.pane > * {
  height: 100%;
}

.empty-state {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--text-muted);
  font-size: 14px;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: var(--tab-inactive-background);
  border: 1px solid var(--border-color);
  border-radius: 10px 10px 0 0;
  font-size: 12px;
  color: var(--text-muted);
  margin-top: auto;
}

.preview-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.88);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.reminder-modal {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.reminder-backdrop {
  position: absolute;
  inset: 0;
  /* 使用全局模态遮罩透明度，随浅色/深色模式变化 */
  background: var(--modal-overlay);
}

.reminder-card {
  position: relative;
  z-index: 1;
  width: 360px;
  max-width: calc(100% - 40px);
  border-radius: 14px;
  /* 固定为纯白底 + 黑色文字，不透明 */
  background: #ffffff;
  color: #000000;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  padding: 16px 18px 14px;
}

.reminder-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 600;
}

.reminder-text {
  margin: 0 0 4px;
  font-size: 14px;
}

.reminder-meta {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-muted);
}

.reminder-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 1024px) {
  .desktop {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .hero-right {
    width: 100%;
  }

  .pane {
    height: auto;
    min-height: 60vh;
  }
}
</style>
