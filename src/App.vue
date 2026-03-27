<template>
  <!-- 未登录状态 - 显示登录页面 -->
  <div v-if="!isLoggedIn" class="app-wrapper">
    <LoginPage @login="handleLogin" />
  </div>

  <!-- 已登录状态 - 显示应用主界面 -->
  <div v-else class="app-container">
    <!-- 通知系统 -->
    <NotificationSystem ref="notificationSystemRef" />

    <!-- 文件预览弹窗 -->
    <div v-if="previewFile" class="preview-modal">
      <FilePreview 
        :file-path="previewFile.path"
        :file-name="previewFile.name"
        :file-size="formatFileSize(previewFile.size)"
        @close="closeFilePreview"
      />
    </div>

    <!-- 顶部导航栏 -->
    <header class="app-header">
      <div class="header-left">
        <h1 class="app-title">📁 WebOS Share</h1>
        <p class="subtitle">个人共享系统</p>
      </div>
      <div class="header-right">
        <div class="server-info">
          <span v-if="serverInfo">
            🌐 {{ serverInfo.hostname }} | {{ serverInfo.ip }}:{{ serverInfo.port }}
          </span>
          <button class="btn-primary" @click="selectFolder" v-if="isElectron">
            📂 选择文件夹
          </button>
        </div>
      </div>
    </header>

    <!-- 二维码区域（仅在电脑端显示）-->
    <div class="qrcode-section" v-if="isElectron && qrcodeUrl">
      <div class="qrcode-container">
        <img :src="qrcodeUrl" alt="QR Code" class="qrcode-img">
        <p class="qrcode-tip">手机扫描即可访问</p>
      </div>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 左侧边栏 -->
      <aside class="sidebar">
        <nav class="nav-menu">
          <ul>
            <li :class="{ active: currentView === 'files' }">
              <a href="#" @click.prevent="currentView = 'files'">📄 文件浏览</a>
            </li>
            <li :class="{ active: currentView === 'search' }">
              <a href="#" @click.prevent="currentView = 'search'">🔍 文件搜索</a>
            </li>
            <li :class="{ active: currentView === 'editor' }">
              <a href="#" @click.prevent="currentView = 'editor'">✏️ 文本编辑</a>
            </li>
            <li :class="{ active: currentView === 'devices' }">
              <a href="#" @click.prevent="currentView = 'devices'">🌐 设备管理</a>
            </li>
            <li :class="{ active: currentView === 'settings' }">
              <a href="#" @click.prevent="currentView = 'settings'">⚙️ 设置</a>
            </li>
          </ul>
        </nav>
      </aside>

      <!-- 右侧内容区 -->
      <section class="content-area">
        <!-- 文件浏览视图 -->
        <div class="view" v-show="currentView === 'files'">
          <FileExplorer 
            :path="currentPath" 
            @navigate="navigatePath"
            @open-file="openFile"
            @delete-item="deleteItem"
            @preview-file="startFilePreview"
          />
        </div>

        <!-- 文件搜索视图 -->
        <div class="view" v-show="currentView === 'search'">
          <SearchPage 
            @navigate="navigatePath; currentView = 'files'"
            @open-file="openFile"
            @preview-file="startFilePreview"
          />
        </div>

        <!-- 文本编辑视图 -->
        <div class="view" v-show="currentView === 'editor'">
          <FileEditor 
            v-if="selectedFile"
            :file-path="selectedFile"
            :file-content="fileContent"
            @save="saveFile"
            @close="selectedFile = null"
          />
          <div class="empty-state" v-else>
            <p>请从文件浏览器中选择一个文本文件进行编辑</p>
          </div>
        </div>

        <!-- 设备管理视图 -->
        <div class="view" v-show="currentView === 'devices'">
          <DeviceManager />
        </div>

        <!-- 设置视图 -->
        <div class="view" v-show="currentView === 'settings'">
          <Settings 
            :selected-path="selectedPath"
            :is-electron="isElectron"
            @change-path="changeFolder"
          />
        </div>
      </section>
    </div>

    <!-- 状态栏 -->
    <footer class="status-bar">
      <span>{{ statusMessage }}</span>
      <span v-if="lastModified">最后修改: {{ lastModified }}</span>
    </footer>
  </div>
</template>

<script>
import { ref, onMounted, computed } from 'vue'
import LoginPage from './views/LoginPage.vue'
import FileExplorer from './components/FileExplorer.vue'
import FileEditor from './components/FileEditor.vue'
import FilePreview from './components/FilePreview.vue'
import NotificationSystem from './components/NotificationSystem.vue'
import DeviceManager from './components/DeviceManager.vue'
import SearchPage from './components/SearchPage.vue'
import Settings from './components/Settings.vue'
import { fileAPI, serverAPI, authAPI, getToken, clearToken } from './api/client.js'
import { setNotificationRef, notifySuccess, notifyError } from './api/notification.js'

export default {
  components: {
    LoginPage,
    FileExplorer,
    FileEditor,
    FilePreview,
    NotificationSystem,
    DeviceManager,
    SearchPage,
    Settings
  },
  setup() {
    const isLoggedIn = ref(false)
    const currentView = ref('files')
    const currentPath = ref('/')
    const selectedFile = ref(null)
    const fileContent = ref('')
    const statusMessage = ref('就绪')
    const lastModified = ref(null)
    const serverInfo = ref(null)
    const selectedPath = ref(null)
    const isElectron = ref(false)
    const qrcodeUrl = ref(null)
    const previewFile = ref(null)
    const notificationSystemRef = ref(null)

    onMounted(async () => {
      // 初始化通知系统
      if (notificationSystemRef.value) {
        setNotificationRef(notificationSystemRef.value)
        console.log('✅ 通知系统已初始化')
      }
      // 检查是否已登录
      const token = getToken()
      if (token) {
        try {
          // 验证 token 是否有效
          await authAPI.verifyToken()
          isLoggedIn.value = true
          console.log('✅ Token 验证成功，已登录')
        } catch (error) {
          console.error('❌ Token 验证失败:', error.message)
          clearToken()
          isLoggedIn.value = false
          return
        }
      }

      // 只在登录后才加载服务器信息
      if (!isLoggedIn.value) return

      // 检查是否在 Electron 环境
      isElectron.value = !!window.electron
      
      if (isElectron.value) {
        try {
          serverInfo.value = await window.electron.getServerInfo()
          selectedPath.value = await window.electron.getSelectedPath()
          
          // 生成二维码
          const url = `http://${serverInfo.value.ip}:${serverInfo.value.port}`
          qrcodeUrl.value = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`
        } catch (error) {
          console.error('获取服务器信息失败:', error)
        }
      } else {
        // Web 环境
        try {
          const res = await serverAPI.getInfo()
          serverInfo.value = res.data
        } catch (error) {
          console.error('获取服务器信息失败:', error)
        }
      }

      // 监听登出事件
      window.addEventListener('logout', (event) => {
        console.log('⚠️', event.detail)
        isLoggedIn.value = false
      })
    })

    const selectFolder = async () => {
      if (isElectron.value && window.electron) {
        await window.electron.getServerInfo()
      }
    }

    const navigatePath = (path) => {
      currentPath.value = path
    }

    const openFile = async (filePath) => {
      try {
        console.log(`📖 打开文件: ${filePath}`)
        const res = await fileAPI.readFile(filePath)
        selectedFile.value = filePath
        fileContent.value = res.data.content
        currentView.value = 'editor'
        statusMessage.value = `✅ 已打开: ${filePath}`
        console.log(`✅ 文件成功打开: ${filePath}`)
      } catch (error) {
        console.error(`❌ 打开文件失败: ${filePath}`, error)
        statusMessage.value = `❌ 打开文件失败: ${error.message}`
        alert(`❌ 无法打开文件: ${error.message}`)
      }
    }

    const saveFile = async (content) => {
      try {
        console.log(`💾 保存文件: ${selectedFile.value}`)
        const res = await fileAPI.writeFile(selectedFile.value, content)
        fileContent.value = content
        statusMessage.value = `✅ 已保存: ${selectedFile.value}`
        lastModified.value = new Date().toLocaleTimeString()
        console.log(`✅ 文件保存成功: ${selectedFile.value}`)
        notifySuccess('保存成功', `文件已保存到 ${selectedFile.value}`)
      } catch (error) {
        console.error(`❌ 保存文件失败: ${selectedFile.value}`, error)
        statusMessage.value = `❌ 保存文件失败: ${error.message}`
        notifyError('保存失败', error.message)
      }
    }

    const deleteItem = async (path) => {
      const itemName = path.split('/').pop() || path
      if (confirm(`确定要删除 "${itemName}" 吗？`)) {
        try {
          console.log(`🗑️ 开始删除: ${path}`)
          await fileAPI.deleteItem(path)
          console.log(`✅ 删除成功: ${path}`)
          statusMessage.value = `✅ 已删除: ${path}`
          lastModified.value = new Date().toLocaleTimeString()
          notifySuccess('删除成功', `"${itemName}" 已删除`)
          // 刷新当前目录 - 延迟确保服务器已处理
          setTimeout(() => {
            navigatePath(currentPath.value)
          }, 300)
        } catch (error) {
          console.error(`❌ 删除失败: ${path}`, error)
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

    /**
     * 开始预览文件
     */
    const startFilePreview = (fileData) => {
      previewFile.value = fileData
    }

    /**
     * 关闭预览
     */
    const closeFilePreview = () => {
      previewFile.value = null
    }

    /**
     * 格式化文件大小
     */
    const formatFileSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    /**
     * 处理登录成功
     */
    const handleLogin = async (token) => {
      isLoggedIn.value = true
      console.log('🎉 登录成功，正在加载应用...')
      
      // 刷新页面以重新加载应用
      setTimeout(() => {
        window.location.reload()
      }, 500)
    }

    return {
      isLoggedIn,
      handleLogin,
      currentView,
      currentPath,
      selectedFile,
      fileContent,
      statusMessage,
      lastModified,
      serverInfo,
      selectedPath,
      isElectron,
      qrcodeUrl,
      previewFile,
      notificationSystemRef,
      selectFolder,
      navigatePath,
      openFile,
      saveFile,
      deleteItem,
      changeFolder,
      startFilePreview,
      closeFilePreview,
      formatFileSize
    }
  }
}
</script>

<style scoped>
.app-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: #f5f5f5;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

/* 预览弹窗 */
.preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.9);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
}

.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.app-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  opacity: 0.9;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.server-info {
  font-size: 12px;
  opacity: 0.9;
}

.btn-primary {
  padding: 8px 16px;
  background-color: rgba(255, 255, 255, 0.3);
  border: 1px solid white;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.btn-primary:hover {
  background-color: rgba(255, 255, 255, 0.5);
}

.qrcode-section {
  display: flex;
  justify-content: center;
  padding: 16px;
  background-color: white;
  border-bottom: 1px solid #ddd;
}

.qrcode-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.qrcode-img {
  width: 160px;
  height: 160px;
  border: 2px solid #667eea;
  border-radius: 4px;
  padding: 8px;
}

.qrcode-tip {
  margin: 0;
  font-size: 12px;
  color: #666;
}

.main-content {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.sidebar {
  width: 200px;
  background-color: #fff;
  border-right: 1px solid #ddd;
  overflow-y: auto;
}

.nav-menu ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.nav-menu li {
  border-bottom: 1px solid #eee;
}

.nav-menu a {
  display: block;
  padding: 12px 16px;
  color: #333;
  text-decoration: none;
  transition: all 0.3s ease;
  cursor: pointer;
}

.nav-menu a:hover {
  background-color: #f0f0f0;
  color: #667eea;
}

.nav-menu li.active a {
  background-color: #e8eaf6;
  color: #667eea;
  font-weight: 500;
  border-left: 3px solid #667eea;
  padding-left: 13px;
}

.content-area {
  flex: 1;
  overflow: auto;
  background-color: white;
}

.view {
  padding: 0;
  height: 100%;
  overflow: auto;
}

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  color: #999;
  font-size: 14px;
}

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  background-color: #f9f9f9;
  border-top: 1px solid #ddd;
  font-size: 12px;
  color: #666;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .app-header {
    flex-direction: column;
    gap: 12px;
  }

  .header-left {
    width: 100%;
  }

  .header-right {
    width: 100%;
    flex-direction: column;
  }

  .qrcode-section {
    display: none;
  }

  .main-content {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid #ddd;
    max-height: 60px;
  }

  .nav-menu ul {
    display: flex;
    flex-direction: row;
  }

  .nav-menu li {
    border-bottom: none;
    border-right: 1px solid #eee;
  }

  .nav-menu a {
    white-space: nowrap;
  }
}
</style>
