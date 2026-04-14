import { defineStore } from 'pinia'

const makeId = (prefix = 'tab') => `${prefix}-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}`

// 从localStorage恢复tab状态
const loadPersistedState = () => {
  try {
    const saved = localStorage.getItem('webos_tabs_state')
    if (saved) {
      const parsed = JSON.parse(saved)
      // 确保至少有桌面tab
      if (parsed.tabs && parsed.tabs.length > 0) {
        return parsed
      }
    }
  } catch (err) {
    console.warn('恢复tab状态失败:', err)
  }
  return null
}

const defaultState = {
  tabs: [
    {
      id: 'desktop',
      name: '桌面',
      type: 'desktop',
      icon: '⌂',
      closeable: false
    }
  ],
  activeTabId: 'desktop'
}

export const useTabStore = defineStore('tabStore', {
  state: () => {
    const persisted = loadPersistedState()
    return persisted || defaultState
  },
  getters: {
    activeTab(state) {
      return state.tabs.find((tab) => tab.id === state.activeTabId) || state.tabs[0]
    }
  },
  actions: {
    // 保存状态到localStorage
    persistState() {
      try {
        const state = {
          tabs: this.tabs,
          activeTabId: this.activeTabId
        }
        localStorage.setItem('webos_tabs_state', JSON.stringify(state))
      } catch (err) {
        console.warn('保存tab状态失败:', err)
      }
    },
    activateTab(tabId) {
      if (this.tabs.find((tab) => tab.id === tabId)) {
        this.activeTabId = tabId
        this.persistState()
      }
    },
    closeTab(tabId) {
      const tab = this.tabs.find((t) => t.id === tabId)
      if (!tab || tab.closeable === false) return

      const index = this.tabs.findIndex((t) => t.id === tabId)
      this.tabs.splice(index, 1)

      if (this.activeTabId === tabId) {
        const fallback = this.tabs[index - 1] || this.tabs[index] || this.tabs[0]
        this.activeTabId = fallback?.id || 'desktop'
      }
      this.persistState()
    },
    closeAllTabs() {
      this.tabs = this.tabs.filter((tab) => tab.closeable === false)
      this.activeTabId = this.tabs[0]?.id || 'desktop'
      this.persistState()
    },
    moveTab(sourceTabId, targetTabId, position = 'before') {
      if (!sourceTabId || !targetTabId || sourceTabId === targetTabId) return

      const fromIndex = this.tabs.findIndex((tab) => tab.id === sourceTabId)
      const targetIndex = this.tabs.findIndex((tab) => tab.id === targetTabId)
      if (fromIndex < 0 || targetIndex < 0) return

      const sourceTab = this.tabs[fromIndex]
      if (!sourceTab || sourceTab.closeable === false) return

      const firstMovableIndex = this.tabs.findIndex((tab) => tab.closeable !== false)
      const minIndex = firstMovableIndex >= 0 ? firstMovableIndex : 0
      let insertIndex = targetIndex + (position === 'after' ? 1 : 0)

      if (fromIndex < insertIndex) {
        insertIndex -= 1
      }

      insertIndex = Math.max(minIndex, Math.min(insertIndex, this.tabs.length - 1))
      if (insertIndex === fromIndex) return

      const [movedTab] = this.tabs.splice(fromIndex, 1)
      const safeInsertIndex = Math.max(minIndex, Math.min(insertIndex, this.tabs.length))
      this.tabs.splice(safeInsertIndex, 0, movedTab)
      this.persistState()
    },
    openSingletonTab(type, { name, icon, meta = null }) {
      const existing = this.tabs.find((tab) => tab.type === type)
      if (existing) {
        this.activeTabId = existing.id
        this.persistState()
        return existing.id
      }
      const id = makeId(type)
      this.tabs.push({
        id,
        name,
        icon,
        type,
        closeable: true,
        ...(meta && typeof meta === 'object' ? { meta: { ...meta } } : {})
      })
      this.activeTabId = id
      this.persistState()
      return id
    },
    updateTabMeta(tabId, patch) {
      if (!tabId || !patch || typeof patch !== 'object') return

      const target = this.tabs.find((tab) => tab.id === tabId)
      if (!target) return

      const currentMeta = target.meta && typeof target.meta === 'object' ? target.meta : {}
      target.meta = {
        ...currentMeta,
        ...patch
      }
      this.persistState()
    },
    openFileTab(name = '文件浏览') {
      return this.openSingletonTab('files', { name, icon: '📂' })
    },
    openSearchTab(name = '搜索') {
      return this.openSingletonTab('search', { name, icon: '🔍' })
    },
    openDeviceTab(name = '设备管理') {
      return this.openSingletonTab('devices', { name, icon: '🌐' })
    },
    openSettingsTab(name = '系统设置') {
      return this.openSingletonTab('settings', { name, icon: '⚙️' })
    },
    openEditorTab(filePath = '', name = '编辑器') {
      const existing = this.tabs.find(
        (tab) => tab.type === 'editor' && tab.meta?.filePath === filePath && filePath
      )
      if (existing) {
        this.activeTabId = existing.id
        this.persistState()
        return existing.id
      }

      const fileName = filePath ? filePath.split('/').pop() || name : name
      const id = makeId('editor')
      this.tabs.push({
        id,
        name: fileName,
        icon: '✏️',
        type: 'editor',
        meta: { filePath },
        closeable: true
      })
      this.activeTabId = id
      this.persistState()
      return id
    },
    openTaskflowTab(name = '任务日历') {
      return this.openSingletonTab('taskflow', {
        name,
        icon: '📅',
        meta: {
          jumpToTodayOnFirstMount: true
        }
      })
    },
    openCalculatorTab(name = '计算器') {
      return this.openSingletonTab('calculator', { name, icon: '🧮' })
    },
    openChecklistTab(name = '检查清单') {
      return this.openSingletonTab('checklist', { name, icon: '✅' })
    },
    openWeatherTab(name = '天气') {
      return this.openSingletonTab('weather', { name, icon: '🌤️' })
    },
    openSystemConsoleTab(name = '系统控制台') {
      return this.openSingletonTab('system-console', { name, icon: '🖥️' })
    }
  }
})
