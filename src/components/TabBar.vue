<template>
  <div class="tab-bar">
    <!-- 标签列表 -->
    <div class="tabs-container">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-item"
        :class="{ active: tab.id === activeTabId }"
        @click="selectTab(tab.id)"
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
    <div class="tab-actions">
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
import { ref, computed } from 'vue'
import { useTabStore } from '../stores/tabStore.js'

export default {
  name: 'TabBar',
  emits: ['close-menu'],
  setup(props, { emit }) {
    const tabStore = useTabStore()
    const showMenu = ref(false)

    const tabs = computed(() => tabStore.tabs)
    const activeTabId = computed(() => tabStore.activeTabId)

    const selectTab = (tabId) => {
      tabStore.activateTab(tabId)
      showMenu.value = false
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

    const closeAllOtherTabs = () => {
      tabStore.closeAllTabs()
      showMenu.value = false
    }

    return {
      tabs,
      activeTabId,
      showMenu,
      selectTab,
      closeTabHandler,
      openNewFile,
      openNewEditor,
      openNewDevice,
      openNewSearch,
      openNewSettings,
      openNewTaskflow,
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
  background: linear-gradient(135deg, rgba(0, 120, 215, 0.16), rgba(118, 75, 162, 0.12));
  padding: 4px 10px;
  height: 52px;
  flex-shrink: 0;
  margin: 0 4px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.12);
  transition: background-color 0.3s ease;
}

.tabs-container {
  display: flex;
  align-items: flex-end;
  height: 100%;
  overflow-x: auto;
  flex-grow: 1;
}

/* 标签项 - Windows 8.1 风格 */
.tab-item {
  display: flex;
  align-items: center;
  padding: 8px 14px;
  height: 42px;
  cursor: pointer;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-color);
  opacity: 0.82;
  transition: all 0.3s ease;
  position: relative;
  border-radius: 10px;
  margin-right: 6px;
}

.tab-item:hover:not(.active) {
  background-color: var(--tile-hover-background);
  opacity: 0.9;
}

.tab-item.active {
  background: var(--tab-active-background);
  opacity: 1;
  font-weight: 700;
  border-color: var(--accent-color);
  box-shadow: 0 12px 20px rgba(0, 0, 0, 0.16);
  transform: translateY(-2px);
}

.tab-item.active:hover {
  background-color: var(--accent-dark);
}

.tab-icon {
  margin-right: 8px;
  font-size: 16px;
}

.tab-name {
  white-space: nowrap;
  font-size: 13px;
}

.tab-close {
  margin-left: 10px;
  background: none;
  border: none;
  color: var(--text-color);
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
  background-color: rgba(0, 0, 0, 0.1);
  opacity: 1;
}

html[data-theme='dark'] .tab-close:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

/* 标签操作区 */
.tab-actions {
  position: relative;
  margin-left: 10px;
}

.btn-add-tab {
  background: var(--accent-color);
  color: white;
  border: none;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.18);
}

.btn-add-tab:hover {
  transform: rotate(90deg);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
}

/* 下拉菜单 - Windows 8.1 风格 */
.tab-menu {
  position: absolute;
  right: 0;
  top: 40px;
  background: var(--tab-active-background);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  box-shadow: 0 5px 15px rgba(0, 0, 0, 0.15);
  z-index: 100;
  width: 220px;
  padding: 8px 0;
  animation: dropdown-anim 0.2s ease-out;
}

@keyframes dropdown-anim {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 15px;
  background: none;
  border: none;
  text-align: left;
  cursor: pointer;
  color: var(--text-color);
  font-size: 14px;
}

.menu-item:hover {
  background-color: var(--tile-hover-background);
}

.menu-item .icon {
  font-size: 16px;
}

.menu-item.danger {
  color: var(--error-color);
}

.menu-item.danger:hover {
  background-color: rgba(229, 57, 53, 0.1);
}

hr {
  border: none;
  border-top: 1px solid var(--border-color);
  margin: 8px 0;
}

/* 过渡动画 */
.dropdown-enter-active, .dropdown-leave-active {
  transition: all 0.15s ease;
}

.dropdown-enter-from, .dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* 响应式 */
@media (max-width: 768px) {
  .tab-bar {
    height: 36px;
    padding: 0 4px;
  }

  .tab-item {
    padding: 4px 10px;
    font-size: 11px;
    max-width: 120px;
  }

  .tab-name {
    display: none;
  }

  .tab-item.active .tab-name {
    display: inline;
  }
}
</style>
