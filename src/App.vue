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
    <ControlCenterPanel v-model="controlCenterVisible" />
    <ConfirmDialog ref="confirmDialogRef" />

    <DesktopTaskbar @open-hub="openHub" @open-control-center="openControlCenter">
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

      <section
        v-else-if="activeTab?.type === 'calculator'"
        :class="['pane', 'pane-calculator', calculatorPaneClass]"
      >
        <template v-if="!calculatorMiniMode">
          <CalculatorApp :mini-mode="false" @toggle-mini-mode="toggleCalculatorMiniMode" />
        </template>
        <div v-else class="calculator-mini-note">计算器已进入小窗模式，可切换到其他应用继续使用。</div>
      </section>

      <section v-else-if="activeTab?.type === 'checklist'" class="pane pane-checklist">
        <ChecklistApp />
      </section>

      <section v-else-if="activeTab?.type === 'weather'" class="pane pane-weather">
        <WeatherApp />
      </section>

      <section v-else-if="activeTab?.type === 'system-console'" class="pane pane-system-console">
        <SystemConsole />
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

    <div
      v-if="calculatorMiniMode"
      ref="calculatorFloatRef"
      class="calculator-float"
      :class="{ dragging: calculatorDragging }"
      :style="calculatorFloatStyle"
    >
      <div class="calculator-float-bar" @pointerdown="startCalculatorDrag">
        <span class="calculator-float-title">CALCULATOR · 小窗模式</span>
        <button class="calculator-float-btn" type="button" @click.stop="disableCalculatorMiniMode">
          还原
        </button>
      </div>
      <div class="calculator-float-content">
        <CalculatorApp :mini-mode="true" @toggle-mini-mode="toggleCalculatorMiniMode" />
      </div>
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
import { ref, onMounted, computed, reactive, watch, onBeforeUnmount, nextTick } from 'vue'
import LoginPage from './views/LoginPage.vue'
import FileExplorer from './components/FileExplorer.vue'
import FileEditor from './components/FileEditor.vue'
import FilePreview from './components/FilePreview.vue'
import NotificationSystem from './components/NotificationSystem.vue'
import NotificationHub from './components/NotificationHub.vue'
import ControlCenterPanel from './components/ControlCenterPanel.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import DeviceManager from './components/DeviceManager.vue'
import SearchPage from './components/SearchPage.vue'
import Settings from './components/Settings.vue'
import TaskFlowApp from './components/TaskFlowApp.vue'
import CalculatorApp from './components/CalculatorApp.vue'
import ChecklistApp from './components/ChecklistApp.vue'
import WeatherApp from './components/WeatherApp.vue'
import SystemConsole from './components/SystemConsole.vue'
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
    ControlCenterPanel,
    ConfirmDialog,
    DeviceManager,
    SearchPage,
    Settings,
    TaskFlowApp,
    CalculatorApp,
    ChecklistApp,
    WeatherApp,
    TabBar,
    DesktopTaskbar,
    StartScreen,
    SystemConsole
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
    const reminderQueue = ref([])
    const notificationSystemRef = ref(null)
    const confirmDialogRef = ref(null)
    const editorSessions = reactive({})

    const hubVisible = ref(false)
    const controlCenterVisible = ref(false)
    const avatarUrl = ref('')
    const deviceName = ref('WebOS Device')
    const hubOrigin = ref({ x: null, y: null })

    const calculatorMiniMode = ref(false)
    const calculatorFloatRef = ref(null)
    const calculatorPosition = ref({ x: 84, y: 96 })
    const calculatorDragging = ref(false)
    const calculatorDragOffset = ref({ x: 0, y: 0 })
    let calculatorDragFrame = 0
    const calculatorDragTarget = { x: 0, y: 0 }

    const startTiles = [
      { key: 'files', label: '文件浏览', appName: 'FILE BROWSER', tone: 'emerald' },
      { key: 'editor', label: '文本编辑', appName: 'TEXT EDITOR', tone: 'blue' },
      { key: 'search', label: '文件搜索', appName: 'SEARCH CONSOLE', tone: 'orange' },
      { key: 'devices', label: '设备管理', appName: 'DEVICE MANAGER', tone: 'cyan' },
      { key: 'settings', label: '系统设置', appName: 'SYSTEM SETTINGS', tone: 'purple' },
      { key: 'taskflow', label: '任务日历', appName: 'TASKFLOW CALENDAR', tone: 'red' },
      { key: 'calculator', label: '计算器', appName: 'CALCULATOR', tone: 'amber' },
      { key: 'checklist', label: '检查清单', appName: 'CHECKLIST', tone: 'cyan' },
      { key: 'weather', label: '天气', appName: 'WEATHER', tone: 'blue' },
      { key: 'system-console', label: '系统控制台', appName: 'SYSTEM CONSOLE', tone: 'slate' }
    ]

    const activeTab = computed(() => tabStore.activeTab)
    const taskflowPaneClass = computed(() =>
      theme.value === 'light' ? 'pane-taskflow-light' : 'pane-taskflow-dark'
    )
    const calculatorPaneClass = computed(() =>
      theme.value === 'light' ? 'pane-calculator-light' : 'pane-calculator-dark'
    )

    const calculatorFloatStyle = computed(() => ({
      transform: `translate3d(${Math.round(calculatorPosition.value.x)}px, ${Math.round(calculatorPosition.value.y)}px, 0)`
    }))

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

    const shouldIgnoreGlobalShortcut = (event) => {
      if (!event) return true
      const target = event.target
      if (!target || typeof target !== 'object') return false

      const tagName = String(target.tagName || '').toLowerCase()
      if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
        return true
      }

      if (target.isContentEditable) {
        return true
      }

      return false
    }

    const handleGlobalShortcuts = (event) => {
      if (!event) return

      const key = String(event.key || '').toLowerCase()
      const isCloseTabShortcut = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && key === 'w'
      if (!isCloseTabShortcut) return

      if (shouldIgnoreGlobalShortcut(event)) return

      const tab = activeTab.value
      if (!tab || tab.closeable === false) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      if (tab.type === 'editor') {
        delete editorSessions[tab.id]
      }

      tabStore.closeTab(tab.id)
    }

    let reminderTimer = null
    const REMINDER_FILE_PATH = '/taskflow-reminders.json'

    const enqueueTaskReminders = (reminders) => {
      if (!Array.isArray(reminders) || reminders.length === 0) return

      const existingIds = new Set(reminderQueue.value.map((item) => item.id))
      if (taskReminder.value?.id) {
        existingIds.add(taskReminder.value.id)
      }

      reminders.forEach((item) => {
        if (!item?.id || existingIds.has(item.id)) return
        reminderQueue.value.push(item)
        existingIds.add(item.id)
      })

      if (!taskReminder.value && reminderQueue.value.length > 0) {
        taskReminder.value = reminderQueue.value.shift()
      }
    }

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

          const dueReminders = []

          Object.values(tasks).forEach((t) => {
            if (!t || !t.remindTime || t.reminded || t.completed) return
            const dateStr = t.date
            if (!dateStr) return
            const remindStr = `${dateStr}T${t.remindTime}`
            const remindAt = new Date(remindStr)
            if (Number.isNaN(remindAt.getTime())) return
            if (remindAt <= now) {
              dueReminders.push({
                id: t.id,
                name: t.name,
                date: dateStr,
                time: t.remindTime,
                remindAt: remindAt.getTime()
              })
              t.reminded = true
            }
          })

          if (dueReminders.length > 0) {
            await fileAPI.writeFile(REMINDER_FILE_PATH, JSON.stringify(state, null, 2))

            const orderedReminders = dueReminders
              .sort((a, b) => a.remindAt - b.remindAt)
              .map(({ remindAt, ...rest }) => rest)

            enqueueTaskReminders(orderedReminders)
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
      window.addEventListener('resize', syncCalculatorPositionOnResize)
      window.addEventListener('keydown', handleGlobalShortcuts, true)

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
      stopCalculatorDrag()
      window.removeEventListener('resize', syncCalculatorPositionOnResize)
      window.removeEventListener('logout', logoutListener)
      window.removeEventListener('keydown', handleGlobalShortcuts, true)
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

    const openCalculatorTab = () => {
      tabStore.openCalculatorTab('计算器')
    }

    const openChecklistTab = () => {
      tabStore.openChecklistTab('检查清单')
    }

    const openWeatherTab = () => {
      tabStore.openWeatherTab('天气')
    }

    const openSystemConsoleTab = () => {
      tabStore.openSystemConsoleTab('系统控制台')
    }

    const clampCalculatorPosition = (x, y) => {
      const shell = calculatorFloatRef.value
      const shellWidth = shell?.offsetWidth || 400
      const shellHeight = shell?.offsetHeight || 680
      const margin = 10
      const maxX = Math.max(margin, window.innerWidth - shellWidth - margin)
      const maxY = Math.max(margin, window.innerHeight - shellHeight - margin)

      return {
        x: Math.min(Math.max(x, margin), maxX),
        y: Math.min(Math.max(y, margin), maxY)
      }
    }

    const updateCalculatorPosition = (x, y) => {
      calculatorPosition.value = clampCalculatorPosition(x, y)
    }

    const onCalculatorDragMove = (event) => {
      if (!calculatorDragging.value) return

      calculatorDragTarget.x = event.clientX - calculatorDragOffset.value.x
      calculatorDragTarget.y = event.clientY - calculatorDragOffset.value.y

      if (calculatorDragFrame) return

      calculatorDragFrame = window.requestAnimationFrame(() => {
        calculatorDragFrame = 0
        if (!calculatorDragging.value) return
        updateCalculatorPosition(calculatorDragTarget.x, calculatorDragTarget.y)
      })
    }

    const stopCalculatorDrag = () => {
      if (!calculatorDragging.value) return
      calculatorDragging.value = false

      if (calculatorDragFrame) {
        window.cancelAnimationFrame(calculatorDragFrame)
        calculatorDragFrame = 0
      }

      window.removeEventListener('pointermove', onCalculatorDragMove)
      window.removeEventListener('pointerup', stopCalculatorDrag)
    }

    const startCalculatorDrag = (event) => {
      if (event.button !== 0) return
      event.preventDefault()

      const shell = calculatorFloatRef.value
      if (!shell) return

      const rect = shell.getBoundingClientRect()
      calculatorDragOffset.value = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
      }

      calculatorDragging.value = true
      window.addEventListener('pointermove', onCalculatorDragMove)
      window.addEventListener('pointerup', stopCalculatorDrag)
    }

    const syncCalculatorPositionOnResize = () => {
      if (!calculatorMiniMode.value) return
      const { x, y } = calculatorPosition.value
      updateCalculatorPosition(x, y)
    }

    const enableCalculatorMiniMode = async () => {
      calculatorMiniMode.value = true
      await nextTick()

      const shell = calculatorFloatRef.value
      const shellWidth = shell?.offsetWidth || 400
      const rightAligned = window.innerWidth - shellWidth - 28
      updateCalculatorPosition(rightAligned, calculatorPosition.value.y)
    }

    const disableCalculatorMiniMode = () => {
      stopCalculatorDrag()
      calculatorMiniMode.value = false
    }

    const toggleCalculatorMiniMode = () => {
      if (calculatorMiniMode.value) {
        disableCalculatorMiniMode()
      } else {
        enableCalculatorMiniMode()
      }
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
        case 'calculator':
          openCalculatorTab()
          break
        case 'checklist':
          openChecklistTab()
          break
        case 'weather':
          openWeatherTab()
          break
        case 'system-console':
          openSystemConsoleTab()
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
      if (reminderQueue.value.length > 0) {
        taskReminder.value = reminderQueue.value.shift()
        return
      }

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
      controlCenterVisible.value = false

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

    const openControlCenter = () => {
      hubVisible.value = false
      controlCenterVisible.value = true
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
      controlCenterVisible,
      avatarUrl,
      animationMode,
      deviceName,
      hubOrigin,
      calculatorMiniMode,
      calculatorFloatRef,
      calculatorDragging,
      calculatorFloatStyle,
      appContainerStyle,
      activeTab,
      taskflowPaneClass,
      calculatorPaneClass,
      currentEditorSession,
      startTiles,
      navigatePath,
      openFilesTab,
      openSearchTab,
      openDevicesTab,
      openSettingsTab,
      openTaskflowTab,
      openCalculatorTab,
      openChecklistTab,
      openWeatherTab,
      openSystemConsoleTab,
      toggleCalculatorMiniMode,
      disableCalculatorMiniMode,
      startCalculatorDrag,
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
      openControlCenter,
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

.pane-calculator {
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.pane-calculator.pane-calculator-light {
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(15, 23, 42, 0.14);
  box-shadow: 0 10px 22px rgba(15, 23, 42, 0.1);
}

.pane-calculator.pane-calculator-dark {
  background: rgba(8, 16, 31, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.calculator-mini-note {
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--text-color);
  font-size: 14px;
  opacity: 0.86;
}

.calculator-float {
  position: fixed;
  left: 0;
  top: 0;
  z-index: 12050;
  width: min(420px, calc(100vw - 20px));
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  overflow: hidden;
  box-shadow: 0 24px 56px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(6px);
  will-change: transform;
}

.calculator-float-bar {
  height: 38px;
  padding: 0 8px 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(10, 18, 36, 0.85);
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
  cursor: grab;
  user-select: none;
}

.calculator-float.dragging .calculator-float-bar {
  cursor: grabbing;
}

.calculator-float-title {
  font-size: 12px;
  letter-spacing: 0.08em;
  color: rgba(236, 244, 255, 0.86);
}

.calculator-float-btn {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.09);
  color: #f8fbff;
  border-radius: 999px;
  min-height: 24px;
  padding: 0 10px;
  font-size: 12px;
  cursor: pointer;
}

.calculator-float-btn:hover {
  filter: brightness(1.08);
}

.calculator-float-content {
  height: min(700px, calc(100vh - 74px));
  background: rgba(7, 13, 24, 0.88);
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
  background: var(--modal-background);
  color: var(--text-color);
  border: 1px solid var(--border-color);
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
  border: 1px solid var(--border-color);
  background: var(--bg-highlight-light);
  color: var(--text-color);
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

  .calculator-float {
    width: calc(100vw - 12px);
  }
}
</style>
