<template>
  <div v-if="!isLoggedIn" class="app-wrapper">
    <LoginPage @login="handleLogin" />
  </div>

  <div v-else class="app-container" :style="appContainerStyle">
    <NotificationSystem ref="notificationSystemRef" />
    <NotificationHub
      v-model="hubVisible"
      :avatar-url="avatarUrl"
      :device-name="deviceName"
      :animation-mode="animationMode"
      :start-x="hubOrigin.x"
      :start-y="hubOrigin.y"
      @logout="handleLogout"
      @open-settings="openSettingsTab"
      @avatar-change="handleAvatarChangeFromHub"
    />
    <ConfirmDialog ref="confirmDialogRef" />

    <DesktopTaskbar @open-hub="openHub">
      <template #left>
        <TabBar />
      </template>
    </DesktopTaskbar>

    <div class="workspace">
      <section v-if="activeTab?.type === 'desktop'" class="desktop-stage">
        <StartScreen :tiles="startTiles" @open="handleTileOpen" />
      </section>

      <section v-else-if="activeTab?.type === 'files'" class="pane">
        <FileExplorer
          :path="currentPath"
          @navigate="navigatePath"
          @open-file="openFile"
          @delete-item="deleteItem"
          @preview-file="startFilePreview"
        />
      </section>

      <section v-else-if="activeTab?.type === 'search'" class="pane">
        <SearchPage
          @navigate="(p) => { navigatePath(p); openFilesTab(); }"
          @open-file="openFile"
          @preview-file="startFilePreview"
        />
      </section>

      <section v-else-if="activeTab?.type === 'devices'" class="pane">
        <DeviceManager />
      </section>

      <section v-else-if="activeTab?.type === 'settings'" class="pane">
        <Settings
          :selected-path="selectedPath"
          :is-electron="isElectron"
          @change-path="changeFolder"
          @logout="handleLogout"
        />
      </section>

      <section
        v-else-if="activeTab?.type === 'taskflow'"
        :class="['pane', 'pane-taskflow', taskflowPaneClass]"
      >
        <TaskFlowApp />
      </section>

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

    <div v-if="previewFile" class="preview-modal">
      <FilePreview
        :file-path="previewFile.path"
        :file-name="previewFile.name"
        :file-size="formatFileSize(previewFile.size)"
        @close="closeFilePreview"
      />
    </div>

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
import NotificationHub from './components/NotificationHub.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import DeviceManager from './components/DeviceManager.vue'
import SearchPage from './components/SearchPage.vue'
import Settings from './components/Settings.vue'
import TaskFlowApp from './components/TaskFlowApp.vue'
import TabBar from './components/TabBar.vue'
import DesktopTaskbar from './components/DesktopTaskbar.vue'
import StartScreen from './components/StartScreen.vue'
import { useTabStore } from './stores/tabStore.js'
import { fileAPI, authAPI, getToken, clearToken } from './api/client.js'
import { setNotificationRef, notifySuccess, notifyError } from './api/notification.js'
import { setDialogRef, confirmDelete } from './api/dialog.js'
import { initWebSocket, disconnectWebSocket, startWatching } from './api/websocket.js'
import { initTheme, useTheme } from './api/theme.js'
import { initAnimationMode, useAnimationMode } from './api/animation.js'
import { initDesktopWallpaper, useDesktopWallpaper } from './api/wallpaper.js'

export default {
  components: {
    LoginPage,
    FileExplorer,
    FileEditor,
    FilePreview,
    NotificationSystem,
    NotificationHub,
    ConfirmDialog,
    DeviceManager,
    SearchPage,
    Settings,
    TaskFlowApp,
    TabBar,
    DesktopTaskbar,
    StartScreen
  },
  setup() {
    const tabStore = useTabStore()
    const { theme } = useTheme()
    const { animationMode } = useAnimationMode()
    const { wallpaperDataUrl } = useDesktopWallpaper()

    const AVATAR_STORAGE_KEY = 'webos_user_avatar'
    const DEVICE_NAME_KEY = 'webos_device_name'

    const isLoggedIn = ref(false)
    const currentPath = ref('/')
    const statusMessage = ref('就绪')
    const lastModified = ref(null)
    const selectedPath = ref(null)
    const isElectron = ref(false)
    const previewFile = ref(null)
    const taskReminder = ref(null)
    const notificationSystemRef = ref(null)
    const confirmDialogRef = ref(null)
    const editorSessions = reactive({})

    const hubVisible = ref(false)
    const avatarUrl = ref('')
    const deviceName = ref('WebOS Device')
    const hubOrigin = ref({ x: null, y: null })

    const startTiles = [
      { key: 'files', label: '文件浏览', appName: 'FILE BROWSER', tone: 'emerald' },
      { key: 'editor', label: '文本编辑', appName: 'TEXT EDITOR', tone: 'blue' },
      { key: 'search', label: '文件搜索', appName: 'SEARCH CONSOLE', tone: 'orange' },
      { key: 'devices', label: '设备管理', appName: 'DEVICE MANAGER', tone: 'cyan' },
      { key: 'settings', label: '系统设置', appName: 'SYSTEM SETTINGS', tone: 'purple' },
      { key: 'taskflow', label: '任务日历', appName: 'TASKFLOW CALENDAR', tone: 'red' }
    ]

    const activeTab = computed(() => tabStore.activeTab)
    const taskflowPaneClass = computed(() =>
      theme.value === 'light' ? 'pane-taskflow-light' : 'pane-taskflow-dark'
    )

    const appContainerStyle = computed(() => {
      const wallpaper = wallpaperDataUrl.value
      if (!wallpaper) return null

      return {
        backgroundImage: `url("${wallpaper}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center center',
        backgroundRepeat: 'no-repeat'
      }
    })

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

    const logoutListener = () => {
      isLoggedIn.value = false
      disconnectWebSocket()
    }

    let reminderTimer = null
    const REMINDER_FILE_PATH = '/taskflow-reminders.json'

    const startTaskReminderWatcher = () => {
      if (reminderTimer) {
        clearInterval(reminderTimer)
      }

      const checkOnce = async () => {
        try {
          const res = await fileAPI.readFile(REMINDER_FILE_PATH)
          const text = res.data?.content ?? res.content
          const state = JSON.parse(text || '{}')
          const tasks = state.tasks || {}
          const now = new Date()

          let found = null

          Object.values(tasks).forEach((t) => {
            if (!t || !t.remindTime || t.reminded || t.completed) return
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

          if (found) {
            await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(state, null, 2))
            taskReminder.value = found
          }
        } catch (error) {
          // 文件不存在或解析失败时静默忽略
        }
      }

      checkOnce()
      reminderTimer = setInterval(checkOnce, 15 * 1000)
    }

    const loadIdentityInfo = () => {
      try {
        const savedAvatar = localStorage.getItem(AVATAR_STORAGE_KEY)
        if (savedAvatar) {
          avatarUrl.value = savedAvatar
        }
      } catch (e) {
        // ignore
      }

      try {
        const savedName = localStorage.getItem(DEVICE_NAME_KEY)
        if (savedName) {
          deviceName.value = savedName
        }
      } catch (e) {
        // ignore
      }
    }

    const initializeSessionRuntime = async () => {
      isElectron.value = !!window.electron

      if (isElectron.value) {
        try {
          selectedPath.value = await window.electron.getSelectedPath()
        } catch (error) {
          console.warn('获取桌面共享路径失败:', error.message)
        }
      }

      try {
        initWebSocket()
        startWatching()
      } catch (error) {
        console.warn('WebSocket 初始化失败:', error.message)
      }

      startTaskReminderWatcher()
    }

    onMounted(async () => {
      initTheme()
      initAnimationMode()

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

      loadIdentityInfo()
      await initializeSessionRuntime()
      try {
        await initDesktopWallpaper()
      } catch (error) {
        console.warn('初始化壁纸失败:', error?.message || error)
      }
      window.addEventListener('logout', logoutListener)
    })

    onBeforeUnmount(() => {
      if (reminderTimer) {
        clearInterval(reminderTimer)
        reminderTimer = null
      }
      window.removeEventListener('logout', logoutListener)
    })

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

    const handleTileOpen = (tile) => {
      switch (tile.key) {
        case 'files':
          openFilesTab()
          break
        case 'editor':
          openEditorTab()
          break
        case 'search':
          openSearchTab()
          break
        case 'devices':
          openDevicesTab()
          break
        case 'settings':
          openSettingsTab()
          break
        case 'taskflow':
          openTaskflowTab()
          break
        default:
          break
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
      return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i]
    }

    const handleAvatarChangeFromHub = (dataUrl) => {
      if (!dataUrl) return
      avatarUrl.value = dataUrl
      try {
        localStorage.setItem(AVATAR_STORAGE_KEY, dataUrl)
      } catch (e) {}

      try {
        window.dispatchEvent(new CustomEvent('webos-avatar-updated', { detail: dataUrl }))
      } catch (e) {}
    }

    const handleLogin = async () => {
      isLoggedIn.value = true
      loadIdentityInfo()
      await initializeSessionRuntime()
      try {
        await initDesktopWallpaper()
      } catch (error) {
        console.warn('初始化壁纸失败:', error?.message || error)
      }
      window.addEventListener('logout', logoutListener)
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

        setTimeout(() => {
          window.location.reload()
        }, 300)
      }
    }

    const openHub = (payload) => {
      if (payload) {
        if (payload.avatarUrl) {
          avatarUrl.value = payload.avatarUrl
        }
        hubOrigin.value = {
          x: payload.startX ?? null,
          y: payload.startY ?? null
        }
      }

      hubVisible.value = true
    }

    const closeEditorTab = () => {
      const tab = activeTab.value
      if (tab?.type === 'editor') {
        delete editorSessions[tab.id]
        tabStore.closeTab(tab.id)
      }
    }

    return {
      isLoggedIn,
      currentPath,
      statusMessage,
      lastModified,
      selectedPath,
      isElectron,
      previewFile,
      taskReminder,
      notificationSystemRef,
      hubVisible,
      avatarUrl,
      animationMode,
      deviceName,
      hubOrigin,
      appContainerStyle,
      activeTab,
      taskflowPaneClass,
      currentEditorSession,
      startTiles,
      navigatePath,
      openFilesTab,
      openSearchTab,
      openDevicesTab,
      openSettingsTab,
      openTaskflowTab,
      openEditorTab,
      handleTileOpen,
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
      openHub,
      handleAvatarChangeFromHub
    }
  }
}
</script>

<style scoped>
.app-wrapper {
  min-height: 100vh;
}

.app-container {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: #1e3b6f;
  background-image: var(
    --desktop-wallpaper,
    radial-gradient(circle at 15% 18%, rgba(94, 145, 255, 0.25), transparent 34%),
    radial-gradient(circle at 86% 14%, rgba(53, 93, 180, 0.25), transparent 31%),
    linear-gradient(180deg, #244981 0%, #1e3b6f 42%, #17315f 100%)
  );
  background-size: cover;
  background-position: center center;
  background-repeat: no-repeat;
  color: #eef4ff;
}

.workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 8px 10px 10px;
}

.desktop-stage {
  flex: 1;
  min-height: 0;
}

.pane {
  background: rgba(10, 22, 44, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 10px;
  padding: 8px;
  height: calc(100vh - 138px);
  overflow: hidden;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.28);
}

.pane-taskflow {
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.pane-taskflow.pane-taskflow-light {
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(15, 23, 42, 0.16);
  box-shadow: 0 10px 22px rgba(15, 23, 42, 0.12);
}

.pane-taskflow.pane-taskflow-dark {
  background: rgba(10, 22, 44, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.pane > * {
  height: 100%;
}

.empty-state {
  display: grid;
  place-items: center;
  height: 100%;
  color: rgba(238, 244, 255, 0.78);
  font-size: 14px;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(6, 14, 30, 0.6);
  backdrop-filter: blur(10px);
  color: rgba(236, 244, 255, 0.88);
  font-size: 12px;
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
  background: var(--modal-overlay);
}

.reminder-card {
  position: relative;
  z-index: 1;
  width: 360px;
  max-width: calc(100% - 40px);
  border-radius: 14px;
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

.btn-primary,
.btn-secondary {
  border-radius: 8px;
  padding: 6px 11px;
  cursor: pointer;
  transition: filter 0.2s ease;
}

.btn-primary {
  border: none;
  background: #2563eb;
  color: #ffffff;
}

.btn-secondary {
  border: 1px solid #d4d4d8;
  background: #f4f4f5;
}

.btn-primary:hover,
.btn-secondary:hover {
  filter: brightness(0.96);
}

@media (max-width: 860px) {
  .pane {
    height: calc(100vh - 156px);
  }
}

@media (max-width: 720px) {
  .workspace {
    padding: 6px;
  }

  .pane {
    height: auto;
    min-height: 58vh;
  }
}
</style>
