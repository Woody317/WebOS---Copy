<template>
  <div class="file-explorer">
    <!-- 路径导航栏 -->
    <div class="breadcrumb">
      <button @click="goToRoot" class="breadcrumb-btn">📂 根目录</button>
      <span v-for="(segment, idx) in pathSegments" :key="idx" class="breadcrumb-segment">
        <span>/</span>
        <button @click="goToPath(idx)">{{ segment }}</button>
      </span>
      <input 
        type="text" 
        v-model="newFolderName" 
        placeholder="输入新文件夹名称"
        class="new-folder-input"
        @keyup.enter="createFolder"
      >
      <button @click="createFolder" class="btn-create">➕ 新建文件夹</button>
    </div>

    <!-- 文件列表 -->
    <div class="file-list">
      <div v-if="files.length === 0" class="no-files">
        <p>此文件夹为空</p>
      </div>
      <div v-else>
        <!-- 文件夹列表 -->
        <div 
          v-for="folder in folders" 
          :key="folder.path"
          class="file-item folder-item"
          @dblclick="navigate(folder.path)"
        >
          <span class="file-icon">📁</span>
          <span class="file-name">{{ folder.name }}</span>
          <div class="file-actions">
            <button @click.stop="deleteItem(folder.path)" class="btn-delete" title="删除">🗑️</button>
          </div>
        </div>

        <!-- 文件列表 -->
        <div 
          v-for="file in filesList" 
          :key="file.path"
          class="file-item"
          :class="{ active: selectedFile === file.path }"
          @click="selectedFile = file.path"
          @dblclick="openFile(file.path)"
        >
          <span class="file-icon">{{ getFileIcon(file.name) }}</span>
          <div class="file-info">
            <span class="file-name">{{ file.name }}</span>
            <span class="file-size">{{ formatSize(file.size) }}</span>
          </div>
          <div class="file-actions">
            <button 
              v-if="isPreviewable(file.name)"
              @click.stop="previewFile(file.path, file.name, file.size)" 
              class="btn-preview" 
              title="预览"
            >
              👁️
            </button>
            <button 
              v-if="isTextFile(file.name)"
              @click.stop="openFile(file.path)" 
              class="btn-edit" 
              title="编辑"
            >
              ✏️
            </button>
            <button @click.stop="downloadFile(file.path)" class="btn-download" title="下载">⬇️</button>
            <button @click.stop="deleteItem(file.path)" class="btn-delete" title="删除">🗑️</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 上传区域 -->
    <div 
      class="upload-area" 
      :class="{ 'drag-over': isDragOver }"
      @drop="handleDrop" 
      @dragover="handleDragOver"
      @dragenter="handleDragOver"
      @dragleave="handleDragLeave"
    >
      <input 
        type="file" 
        ref="fileInput" 
        @change="handleFileSelect" 
        multiple
        style="display: none"
      >
      <button @click="$refs.fileInput.click()" class="btn-upload">
        📤 {{ isDragOver ? '释放以上传文件' : '点击上传文件或拖放到此处' }}
      </button>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { fileAPI } from '../api/client.js'
import { initWebSocket, startWatching, stopWatching, onFilesChanged, isWebSocketConnected } from '../api/websocket.js'
import { notifySuccess, notifyError, notifyWarning, notifyInfo } from '../api/notification.js'

export default {
  props: {
    path: String,
  },
  emits: ['navigate', 'open-file', 'delete-item', 'preview-file'],
  setup(props, { emit }) {
    const files = ref([])
    const newFolderName = ref('')
    const selectedFile = ref(null)
    const fileInput = ref(null)
    const isDragOver = ref(false)
    let unsubscribeFilesChanged = null

    const pathSegments = computed(() => {
      if (!props.path || props.path === '/') return []
      return props.path.split('/').filter(s => s)
    })

    const folders = computed(() => {
      return files.value.filter(f => f.type === 'directory').sort((a, b) => a.name.localeCompare(b.name))
    })

    const filesList = computed(() => {
      return files.value.filter(f => f.type === 'file').sort((a, b) => a.name.localeCompare(b.name))
    })

    const loadFiles = async () => {
      try {
        console.log(`📂 加载文件列表: ${props.path || '/'}`)
        const res = await fileAPI.listDirectory(props.path || '/')
        files.value = res.data.files || []
        console.log(`✅ 加载成功: 找到 ${files.value.length} 个文件/目录`)
      } catch (error) {
        console.error(`❌ 加载文件列表失败: ${props.path || '/'}`, error)
        notifyError('加载失败', `无法加载文件列表: ${error.message}`)
        files.value = []
      }
    }

    // 监听路径变化
    watch(() => props.path, () => {
      loadFiles()
    })

    // 在组件挂载时初始化 WebSocket
    onMounted(() => {
      console.log('📂 FileExplorer 已挂载，初始化 WebSocket')
      
      // 初始化 WebSocket 连接
      initWebSocket()

      // 启动文件监听
      if (isWebSocketConnected()) {
        startWatching()
      }

      // 监听文件变化事件
      unsubscribeFilesChanged = onFilesChanged((data) => {
        console.log(`📡 检测到文件变化:`, data)
        
        // 检查是否是当前路径的变化
        const currentDirPath = props.path || '/'
        const eventDirPath = data.directory
        
        // 如果是当前路径或其子路径的变化，则刷新文件列表
        if (eventDirPath === currentDirPath || eventDirPath.startsWith(currentDirPath + '/')) {
          console.log(`🔄 刷新当前目录的文件列表: ${currentDirPath}`)
          loadFiles()
        }
      })

      // 初始化加载文件
      loadFiles()
    })

    // 在组件卸载时清理
    onUnmounted(() => {
      console.log('📂 FileExplorer 已卸载，清理 WebSocket 监听')
      
      // 停止监听文件变化事件
      if (unsubscribeFilesChanged) {
        unsubscribeFilesChanged()
      }

      // 停止文件监听
      stopWatching()
    })

    const navigate = (filePath) => {
      emit('navigate', filePath)
    }

    const goToRoot = () => {
      emit('navigate', '/')
    }

    const goToPath = (idx) => {
      const newPath = '/' + pathSegments.value.slice(0, idx + 1).join('/')
      emit('navigate', newPath)
    }

    const openFile = (filePath) => {
      emit('open-file', filePath)
    }

    const deleteItem = (filePath) => {
      emit('delete-item', filePath)
    }

    const previewFile = (filePath, fileName, fileSize) => {
      console.log(`👁️ 开始预览: ${fileName}`)
      emit('preview-file', {
        path: filePath,
        name: fileName,
        size: fileSize
      })
    }

    const createFolder = async () => {
      if (!newFolderName.value.trim()) {
        notifyWarning('请输入文件夹名称', '文件夹名称不能为空')
        return
      }
      
      const folderName = newFolderName.value.trim()
      
      // 验证文件夹名称
      if (folderName.includes('/') || folderName.includes('\\')) {
        notifyWarning('无效的文件夹名称', '文件夹名称不能包含斜杠')
        return
      }
      
      try {
        console.log(`📁 创建文件夹: ${folderName} 在 ${props.path || '/'}`)
        await fileAPI.createDirectory(props.path || '/', folderName)
        console.log(`✅ 文件夹创建成功: ${folderName}`)
        newFolderName.value = ''
        await loadFiles()
        notifySuccess('创建成功', `文件夹 "${folderName}" 已创建`)
      } catch (error) {
        console.error(`❌ 创建文件夹失败:`, error)
        notifyError('创建失败', error.message)
      }
    }

    const downloadFile = (filePath) => {
      const url = fileAPI.downloadFile(filePath)
      window.open(url)
    }

    const handleFileSelect = async (event) => {
      const selectedFiles = event.target.files
      if (selectedFiles.length === 0) return

      let successCount = 0
      let failCount = 0

      for (const file of selectedFiles) {
        try {
          console.log(`📤 上传开始: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB)...`)
          await uploadFile(file)
          successCount++
          console.log(`✅ ${file.name} 上传成功`)
        } catch (error) {
          failCount++
          console.error(`❌ ${file.name} 上传失败:`, error.message)
        }
      }

      // 上传完成后刷新列表
      await loadFiles()

      // 显示上传结果
      if (failCount === 0) {
        notifySuccess('上传成功', `成功上传 ${successCount} 个文件`)
      } else {
        notifyWarning('上传完成', `成功 ${successCount} 个，失败 ${failCount} 个`)
      }

      fileInput.value.value = ''
    }

    const handleDrop = async (event) => {
      event.preventDefault()
      isDragOver.value = false
      
      const droppedFiles = event.dataTransfer.files
      if (droppedFiles.length === 0) return
      
      let successCount = 0
      let failCount = 0
      
      console.log(`📥 检测到 ${droppedFiles.length} 个拖放文件`)

      for (const file of droppedFiles) {
        try {
          console.log(`📤 上传开始: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB)...`)
          await uploadFile(file)
          successCount++
          console.log(`✅ ${file.name} 上传成功`)
        } catch (error) {
          failCount++
          console.error(`❌ ${file.name} 上传失败:`, error.message)
        }
      }

      await loadFiles()

      if (failCount === 0) {
        notifySuccess('上传成功', `成功上传 ${successCount} 个文件`)
      } else {
        notifyWarning('上传完成', `成功 ${successCount} 个，失败 ${failCount} 个`)
      }
    }

    const handleDragOver = (event) => {
      event.preventDefault()
      isDragOver.value = true
    }

    const handleDragLeave = () => {
      isDragOver.value = false
    }

    const uploadFile = async (file) => {
      try {
        await fileAPI.uploadFile(props.path || '/', file)
      } catch (error) {
        console.error(`上传 ${file.name} 失败:`, error)
        throw error
      }
    }

    const getFileIcon = (fileName) => {
      const ext = fileName.split('.').pop().toLowerCase()
      const icons = {
        'txt': '📄', 'md': '📝', 'json': '⚙️', 'js': '🟨', 'ts': '🟦',
        'html': '🌐', 'css': '🎨', 'pdf': '📕', 'jpg': '🖼️', 'png': '🖼️',
        'gif': '🎬', 'mp3': '🎵', 'mp4': '🎬', 'zip': '📦', 'rar': '📦'
      }
      return icons[ext] || '📄'
    }

    const isTextFile = (fileName) => {
      const textExtensions = ['txt', 'md', 'json', 'js', 'ts', 'html', 'css', 'py', 'java', 'c', 'cpp', 'sql', 'xml', 'yaml', 'yml', 'sh', 'bash', 'log']
      const ext = fileName.split('.').pop().toLowerCase()
      return textExtensions.includes(ext)
    }

    /**
     * 判断是否可预览的文件
     */
    const isPreviewable = (fileName) => {
      const previewableExtensions = [
        // 图片
        'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
        // 视频
        'mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv',
        // 音频
        'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma',
        // PDF
        'pdf'
      ]
      const ext = fileName.split('.').pop().toLowerCase()
      return previewableExtensions.includes(ext)
    }

    const formatSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    // 初始化
    loadFiles()

    return {
      files,
      pathSegments,
      folders,
      filesList,
      newFolderName,
      selectedFile,
      fileInput,
      isDragOver,
      navigate,
      goToRoot,
      goToPath,
      openFile,
      deleteItem,
      previewFile,
      createFolder,
      downloadFile,
      handleFileSelect,
      handleDrop,
      handleDragOver,
      handleDragLeave,
      getFileIcon,
      isTextFile,
      isPreviewable,
      formatSize
    }
  }
}
</script>

<style scoped>
.file-explorer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--bg-secondary);
  color: var(--text-primary);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background-color: var(--bg-tertiary);
  border-bottom: 1px solid var(--border-color);
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--text-primary);
}

.breadcrumb-btn {
  padding: 4px 8px;
  background-color: #667eea;
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
}

.breadcrumb-btn:hover {
  background-color: #5568d3;
}

.breadcrumb-segment {
  display: flex;
  align-items: center;
  gap: 4px;
}

.breadcrumb-segment button {
  padding: 0;
  background: none;
  border: none;
  color: #667eea;
  cursor: pointer;
  text-decoration: underline;
  font-size: 12px;
}

.new-folder-input {
  padding: 4px 8px;
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 12px;
  flex: 1;
  min-width: 150px;
  background-color: var(--input-bg);
  color: var(--text-primary);
}

.btn-create {
  padding: 4px 12px;
  background-color: #4caf50;
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
}

.btn-create:hover {
  background-color: #45a049;
}

.file-list {
  flex: 1;
  overflow-y: auto;
}

.no-files {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  color: var(--text-tertiary);
}

.file-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-bottom: 1px solid var(--border-color);
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  color: var(--text-primary);
}

.file-item:hover {
  background-color: var(--bg-tertiary);
}

.file-item.active {
  background-color: rgba(102, 126, 234, 0.15);
}

.folder-item {
  font-weight: 500;
}

.folder-item:hover {
  background-color: rgba(255, 152, 0, 0.1);
}

.file-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.file-info {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.file-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.file-size {
  font-size: 11px;
  color: var(--text-tertiary);
}

.file-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.file-item:hover .file-actions {
  opacity: 1;
}

.btn-edit, .btn-download, .btn-delete, .btn-preview {
  padding: 4px 8px;
  border: none;
  background-color: transparent;
  cursor: pointer;
  font-size: 14px;
  border-radius: 3px;
  transition: all 0.2s ease;
}

.btn-preview:hover {
  background-color: rgba(102, 126, 234, 0.15);
}

.btn-edit:hover {
  background-color: rgba(63, 81, 181, 0.15);
}

.btn-download:hover {
  background-color: rgba(76, 175, 80, 0.15);
}

.btn-delete:hover {
  background-color: rgba(244, 67, 54, 0.15);
}

.upload-area {
  padding: 12px;
  border-top: 1px solid var(--border-color);
  background-color: var(--bg-tertiary);
  transition: background-color 0.3s ease;
  color: var(--text-primary);
}

.upload-area.drag-over {
  background-color: rgba(102, 126, 234, 0.15);
}

.btn-upload {
  width: 100%;
  padding: 12px;
  border: 2px dashed #667eea;
  background-color: #f5f5f5;
  border-radius: 4px;
  color: #667eea;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.upload-area.drag-over .btn-upload {
  border-color: #4caf50;
  color: #4caf50;
  background-color: #e8f5e9;
  font-weight: bold;
}

.btn-upload:hover {
  background-color: #e8eaf6;
  border-color: #5568d3;
}
</style>
