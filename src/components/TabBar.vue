<template>
  <div class="tab-bar" :class="{ 'icon-only-mode': iconOnlyMode }">
    <!-- 标签列表 -->
    <div ref="tabsContainerRef" class="tabs-container">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-item"
        :class="{
          active: tab.id === activeTabId,
          closeable: tab.closeable,
          fixed: tab.closeable === false,
          dragging: tab.id === draggingTabId,
          'drag-over-left': tab.id === dragOverTabId && dragOverSide === 'before',
          'drag-over-right': tab.id === dragOverTabId && dragOverSide === 'after'
        }"
        :title="tab.name"
        :draggable="tabs.length > 1 && tab.closeable !== false"
        @click="selectTab(tab.id)"
        @dragstart="handleDragStart($event, tab.id)"
        @dragover="handleDragOver($event, tab.id)"
        @drop="handleDrop($event, tab.id)"
        @dragend="handleDragEnd"
      >
        <span class="tab-icon">{{ tab.icon }}</span>
        <span class="tab-name">{{ tab.name }}</span>
        <button
          v-if="tab.closeable"
          class="tab-close"
          @click.stop="closeTabHandler(tab.id)"
          title="关闭此标签"
        >
          ✕
        </button>
      </div>
    </div>

    <!-- 新建标签菜单 -->
    <div ref="tabActionsRef" class="tab-actions">
      <button
        class="btn-add-tab"
        @click="showMenu = !showMenu"
        title="打开新标签"
      >
        ➕
      </button>

      <!-- 下拉菜单 -->
      <transition name="dropdown">
        <div v-if="showMenu" class="tab-menu">
          <button @click="openNewFile" class="menu-item">
            <span class="icon">📁</span>
            <span>打开文件浏览器</span>
          </button>
          <button @click="openNewEditor" class="menu-item">
            <span class="icon">✏️</span>
            <span>打开编辑器</span>
          </button>
          <button @click="openNewDevice" class="menu-item">
            <span class="icon">🌐</span>
            <span>打开设备管理</span>
          </button>
          <button @click="openNewSearch" class="menu-item">
            <span class="icon">🔍</span>
            <span>打开搜索</span>
          </button>
          <button @click="openNewSettings" class="menu-item">
            <span class="icon">⚙️</span>
            <span>打开设置</span>
          </button>
          <button @click="openNewTaskflow" class="menu-item">
            <span class="icon">📅</span>
            <span>打开任务日历</span>
          </button>
          <button @click="openNewCalculator" class="menu-item">
            <span class="icon">🧮</span>
            <span>打开计算器</span>
          </button>
          <button @click="openNewChecklist" class="menu-item">
            <span class="icon">✅</span>
            <span>打开检查清单</span>
          </button>
          <button @click="openNewWeather" class="menu-item">
            <span class="icon">🌤️</span>
            <span>打开天气</span>
          </button>
          <hr/>
          <button @click="closeAllOtherTabs" class="menu-item danger">
            <span class="icon">🗑️</span>
            <span>关闭所有标签</span>
          </button>
        </div>
      </transition>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useTabStore } from '../stores/tabStore.js'

export default {
  name: 'TabBar',
  emits: ['close-menu'],
  setup(props, { emit }) {
    const tabStore = useTabStore()
    const showMenu = ref(false)
    const draggingTabId = ref(null)
    const dragOverTabId = ref(null)
    const dragOverSide = ref('before')
    const isDragging = ref(false)
    const lastMoveSignature = ref('')
    const tabsContainerRef = ref(null)
    const tabActionsRef = ref(null)
    const iconOnlyMode = ref(false)

    let compactCheckTimer = null

    const tabs = computed(() => tabStore.tabs)
    const activeTabId = computed(() => tabStore.activeTabId)

    const detectOverflowInExpandedMode = () => {
      const container = tabsContainerRef.value
      if (!(container instanceof HTMLElement)) return false

      // Temporarily force expanded styles to avoid false negatives while in icon-only mode.
      container.classList.add('measure-expanded')
      const shouldCompact = container.scrollWidth > container.clientWidth + 1
      container.classList.remove('measure-expanded')

      return shouldCompact
    }

    const updateCompactMode = async () => {
      await nextTick()
      iconOnlyMode.value = detectOverflowInExpandedMode()
    }

    const scheduleCompactCheck = () => {
      if (compactCheckTimer) {
        clearTimeout(compactCheckTimer)
      }

      compactCheckTimer = setTimeout(() => {
        updateCompactMode()
      }, 60)
    }

    const selectTab = (tabId) => {
      if (isDragging.value) return
      tabStore.activateTab(tabId)
      showMenu.value = false
    }

    const resolveDropSide = (event) => {
      const target = event.currentTarget
      if (!(target instanceof HTMLElement)) return 'before'

      const rect = target.getBoundingClientRect()
      const midpoint = rect.left + rect.width / 2
      return event.clientX >= midpoint ? 'after' : 'before'
    }

    const handleDragStart = (event, tabId) => {
      draggingTabId.value = tabId
      dragOverTabId.value = null
      dragOverSide.value = 'before'
      isDragging.value = true
      lastMoveSignature.value = ''

      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', tabId)
      }
    }

    const handleDragOver = (event, targetTabId) => {
      if (!draggingTabId.value) return

      event.preventDefault()
      if (draggingTabId.value === targetTabId) return

      const side = resolveDropSide(event)
      dragOverTabId.value = targetTabId
      dragOverSide.value = side

      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move'
      }

      const moveSignature = `${draggingTabId.value}:${targetTabId}:${side}`
      if (moveSignature === lastMoveSignature.value) return

      tabStore.moveTab(draggingTabId.value, targetTabId, side)
      lastMoveSignature.value = moveSignature
    }

    const handleDrop = (event, targetTabId) => {
      event.preventDefault()
      if (draggingTabId.value && draggingTabId.value !== targetTabId) {
        const side = resolveDropSide(event)
        tabStore.moveTab(draggingTabId.value, targetTabId, side)
      }
      dragOverTabId.value = null
      dragOverSide.value = 'before'
      lastMoveSignature.value = ''
    }

    const handleDragEnd = () => {
      draggingTabId.value = null
      dragOverTabId.value = null
      dragOverSide.value = 'before'
      lastMoveSignature.value = ''

      // Delay prevents accidental tab activate click after drop.
      setTimeout(() => {
        isDragging.value = false
      }, 0)
    }

    const closeTabHandler = (tabId) => {
      tabStore.closeTab(tabId)
      showMenu.value = false
    }

    const openNewFile = () => {
      tabStore.openFileTab('文件浏览')
      showMenu.value = false
    }

    const openNewEditor = () => {
      tabStore.openEditorTab('', '新编辑器')
      showMenu.value = false
    }

    const openNewDevice = () => {
      tabStore.openDeviceTab('设备管理')
      showMenu.value = false
    }

    const openNewSearch = () => {
      tabStore.openSearchTab('搜索')
      showMenu.value = false
    }

    const openNewSettings = () => {
      tabStore.openSettingsTab('系统设置')
      showMenu.value = false
    }

    const openNewTaskflow = () => {
      tabStore.openTaskflowTab('任务日历')
      showMenu.value = false
    }

    const openNewCalculator = () => {
      tabStore.openCalculatorTab('计算器')
      showMenu.value = false
    }

    const openNewChecklist = () => {
      tabStore.openChecklistTab('检查清单')
      showMenu.value = false
    }

    const openNewWeather = () => {
      tabStore.openWeatherTab('天气')
      showMenu.value = false
    }

    const closeAllOtherTabs = () => {
      tabStore.closeAllTabs()
      showMenu.value = false
    }

    const handleWindowResize = () => {
      scheduleCompactCheck()
    }

    const handleOutsidePointerDown = (event) => {
      if (!showMenu.value) return

      const actions = tabActionsRef.value
      if (!(actions instanceof HTMLElement)) return

      const target = event.target
      if (target instanceof Node && actions.contains(target)) return

      showMenu.value = false
    }

    watch(
      () => tabs.value.map((tab) => `${tab.id}:${tab.name}:${tab.closeable}`).join('|'),
      () => {
        scheduleCompactCheck()
      }
    )

    onMounted(() => {
      scheduleCompactCheck()
      window.addEventListener('resize', handleWindowResize)
      document.addEventListener('pointerdown', handleOutsidePointerDown, true)
    })

    onBeforeUnmount(() => {
      window.removeEventListener('resize', handleWindowResize)
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true)
      if (compactCheckTimer) {
        clearTimeout(compactCheckTimer)
      }
    })

    return {
      tabs,
      activeTabId,
      showMenu,
      tabsContainerRef,
      tabActionsRef,
      iconOnlyMode,
      draggingTabId,
      dragOverTabId,
      dragOverSide,
      selectTab,
      handleDragStart,
      handleDragOver,
      handleDrop,
      handleDragEnd,
      closeTabHandler,
      openNewFile,
      openNewEditor,
      openNewDevice,
      openNewSearch,
      openNewSettings,
      openNewTaskflow,
      openNewCalculator,
      openNewChecklist,
      openNewWeather,
      closeAllOtherTabs
    }
  }
}
</script>

<style scoped>
.tab-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: transparent;
  padding: 0;
  height: 42px;
  flex-shrink: 0;
  margin: 0;
}

.tabs-container {
  display: flex;
  align-items: center;
  height: 100%;
  overflow-x: auto;
  flex-grow: 1;
  gap: 6px;
}

.tab-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  height: 36px;
  cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.09);
  color: #eef4ff;
  transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease,
    box-shadow 0.2s ease;
  position: relative;
  border-radius: 8px;
  white-space: nowrap;
  user-select: none;
  cursor: grab;
}

.tab-item:active {
  cursor: grabbing;
}

.tab-item.fixed,
.tab-item.fixed:active {
  cursor: default;
}

.tab-item:hover:not(.active) {
  background-color: rgba(255, 255, 255, 0.16);
  border-color: rgba(255, 255, 255, 0.32);
  transform: translateY(-1px);
}

.tab-item.active {
  background: rgba(145, 186, 255, 0.35);
  font-weight: 700;
  border-color: rgba(192, 218, 255, 0.55);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.24);
}

.tab-item.active:hover {
  background: rgba(145, 186, 255, 0.45);
}

.tab-item.dragging {
  opacity: 0.68;
  transform: scale(0.98);
}

.tab-item.drag-over-left {
  border-color: rgba(122, 196, 255, 0.72);
  box-shadow: inset 2px 0 0 rgba(122, 196, 255, 0.75);
}

.tab-item.drag-over-right {
  border-color: rgba(122, 196, 255, 0.72);
  box-shadow: inset -2px 0 0 rgba(122, 196, 255, 0.75);
}

.tab-icon {
  margin-right: 7px;
  font-size: 15px;
}

.tab-name {
  font-size: 13px;
}

.tab-bar.icon-only-mode .tab-item {
  padding: 8px 10px;
  min-width: 36px;
  justify-content: center;
}

.tab-bar.icon-only-mode .tab-icon {
  margin-right: 0;
}

.tab-bar.icon-only-mode .tab-name {
  display: none;
}

.tab-bar.icon-only-mode .tab-close {
  display: none;
}

.tab-bar.icon-only-mode .tab-item.closeable:hover .tab-close,
.tab-bar.icon-only-mode .tab-item.closeable.active .tab-close {
  display: flex;
  position: absolute;
  top: -5px;
  right: -5px;
  width: 16px;
  height: 16px;
  margin-left: 0;
  background: rgba(12, 22, 38, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.38);
  opacity: 0.92;
}

.tabs-container.measure-expanded .tab-item {
  padding: 8px 12px !important;
  min-width: 0 !important;
  justify-content: flex-start !important;
}

.tabs-container.measure-expanded .tab-icon {
  margin-right: 7px !important;
}

.tabs-container.measure-expanded .tab-name {
  display: inline !important;
}

.tabs-container.measure-expanded .tab-close {
  display: flex !important;
  position: static !important;
  width: 18px !important;
  height: 18px !important;
  margin-left: 8px !important;
  top: auto !important;
  right: auto !important;
  background: none !important;
  border: none !important;
}

.tab-close {
  margin-left: 8px;
  background: none;
  border: none;
  color: #edf4ff;
  opacity: 0.6;
  cursor: pointer;
  border-radius: 50%;
  width: 18px;
  height: 18px;
  display: flex;
  justify-content: center;
  align-items: center;
  transition: all 0.2s ease;
}

.tab-close:hover {
  background-color: rgba(255, 255, 255, 0.16);
  opacity: 1;
}

.tab-actions {
  position: relative;
  margin-left: 10px;
}

.btn-add-tab {
  background: rgba(255, 255, 255, 0.14);
  color: white;
  border: 1px solid rgba(255, 255, 255, 0.28);
  width: 30px;
  height: 30px;
  border-radius: 8px;
  font-size: 15px;
  cursor: pointer;
  transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
  display: flex;
  justify-content: center;
  align-items: center;
}

.btn-add-tab:hover {
  transform: translateY(-1px);
  background: rgba(255, 255, 255, 0.24);
  border-color: rgba(255, 255, 255, 0.4);
}

.tab-menu {
  position: absolute;
  right: 0;
  top: 38px;
  background: rgba(23, 33, 53, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 8px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
  z-index: 100;
  width: 220px;
  padding: 8px 0;
  backdrop-filter: blur(10px);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 13px;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
  color: #eaf2ff;
  font-size: 14px;
}

.menu-item:hover {
  background-color: rgba(127, 178, 255, 0.2);
}

.menu-item .icon {
  font-size: 16px;
}

.menu-item.danger {
  color: #ff9a9a;
}

.menu-item.danger:hover {
  background-color: rgba(255, 82, 82, 0.18);
}

hr {
  border: none;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  margin: 8px 0;
}

.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.15s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 768px) {
  .tab-bar {
    height: 38px;
  }

  .tab-item {
    padding: 4px 8px;
    font-size: 11px;
    max-width: 110px;
    height: 30px;
  }

  .tab-name {
    display: none;
  }

  .tab-item.active .tab-name {
    display: inline;
  }

  .tab-bar.icon-only-mode .tab-item.active .tab-name {
    display: none;
  }
}
</style>
