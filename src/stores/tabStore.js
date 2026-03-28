import { defineStore } from 'pinia'

const makeId = (prefix = 'tab') => `${prefix}-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 6)}`

export const useTabStore = defineStore('tabStore', {
  state: () => ({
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
  }),
  getters: {
    activeTab(state) {
      return state.tabs.find((tab) => tab.id === state.activeTabId) || state.tabs[0]
    }
  },
  actions: {
    activateTab(tabId) {
      if (this.tabs.find((tab) => tab.id === tabId)) {
        this.activeTabId = tabId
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
    },
    closeAllTabs() {
      this.tabs = this.tabs.filter((tab) => tab.closeable === false)
      this.activeTabId = this.tabs[0]?.id || 'desktop'
    },
    openSingletonTab(type, { name, icon }) {
      const existing = this.tabs.find((tab) => tab.type === type)
      if (existing) {
        this.activeTabId = existing.id
        return existing.id
      }
      const id = makeId(type)
      this.tabs.push({ id, name, icon, type, closeable: true })
      this.activeTabId = id
      return id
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
      return id
    }
  }
})
