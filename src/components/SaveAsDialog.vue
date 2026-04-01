<template>
  <div v-if="visible" class="save-as-overlay">
    <div class="save-as-dialog">
      <!-- 对话框头部 -->
      <div class="dialog-header">
        <h2>💾 另存为</h2>
        <button @click="cancel" class="btn-close-dialog">✕</button>
      </div>

      <!-- 对话框主体 -->
      <div class="dialog-body">
        <!-- 当前路径导航 -->
        <div class="path-area">
          <label>📁 保存位置:</label>
          <div class="path-bar">
            <input 
              v-model="currentPath" 
              class="path-input" 
              placeholder="/"
              @keyup.enter="handleLocationChange"
            />
            <button @click="handleLocationChange" class="btn-navigate">转到</button>
          </div>
        </div>

        <!-- 目录列表 -->
        <div class="folder-list">
          <div 
            v-for="item in folderContents"
            :key="item.name"
            class="folder-item"
            :class="{ 'is-directory': item.isDirectory }"
            @dblclick="handleItemDoubleClick(item)"
          >
            <span class="item-icon">{{ item.isDirectory ? '📁' : '📄' }}</span>
            <span class="item-name">{{ item.name }}</span>
          </div>
        </div>

        <!-- 文件名输入 -->
        <div class="filename-area">
          <label for="filename">📝 文件名:</label>
          <input 
            id="filename"
            v-model="filename" 
            class="filename-input" 
            placeholder="输入新文件名..."
            @keyup.enter="save"
          />
        </div>

        <!-- 文件类型提示 -->
        <div class="file-type-hint">
          💡 建议：添加文件扩展名（如 .txt, .md, .json 等）
        </div>
      </div>

      <!-- 对话框操作栏 -->
      <div class="dialog-actions">
        <button @click="cancel" class="btn-cancel">❌ 取消</button>
        <button 
          @click="save" 
          class="btn-save-file"
          :disabled="!filename.trim()"
        >
          💾 保存
        </button>
      </div>

      <!-- 加载状态 -->
      <div v-if="isLoading" class="loading-overlay">
        <span>⏳ 加载中...</span>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, watch } from 'vue'
import { fileAPI } from '../api/client.js'

export default {
  props: {
    visible: Boolean,
    initialFilename: {
      type: String,
      default: 'untitled.txt'
    }
  },
  emits: ['save', 'cancel'],
  setup(props, { emit }) {
    const currentPath = ref('/')
    const filename = ref(props.initialFilename)
    const folderContents = ref([])
    const isLoading = ref(false)

    /**
     * 加载目录内容
     */
    const loadDirectory = async (path) => {
      try {
        isLoading.value = true
        console.log(`📂 加载目录: ${path}`)
        const response = await fileAPI.listDirectory(path)
        
        if (response.data && response.data.files) {
          folderContents.value = response.data.files
            .filter(file => file.isDirectory)
            .sort((a, b) => a.name.localeCompare(b.name))
        }
        console.log(`✅ 加载完成: ${folderContents.value.length} 个文件夹`)
      } catch (error) {
        console.error(`❌ 加载目录失败:`, error)
        alert(`加载目录失败: ${error.message}`)
        folderContents.value = []
      } finally {
        isLoading.value = false
      }
    }

    /**
     * 处理双击进入文件夹
     */
    const handleItemDoubleClick = (item) => {
      if (item.isDirectory) {
        // 规范化路径
        let newPath = currentPath.value.endsWith('/') 
          ? currentPath.value + item.name 
          : currentPath.value + '/' + item.name
        newPath = newPath.replace(/\/+/g, '/')
        currentPath.value = newPath
        loadDirectory(newPath)
      }
    }

    /**
     * 处理路径改变（用户在输入框中输入路径）
     */
    const handleLocationChange = () => {
      const path = currentPath.value.trim() || '/'
      loadDirectory(path)
    }

    /**
     * 保存文件
     */
    const save = async () => {
      if (!filename.value.trim()) {
        alert('请输入文件名')
        return
      }

      try {
        isLoading.value = true
        
        // 规范化路径
        let savePath = currentPath.value.endsWith('/') 
          ? currentPath.value 
          : currentPath.value + '/'
        savePath = savePath.replace(/\/+/g, '/')
        
        const fullPath = savePath + filename.value.trim()
        console.log(`💾 保存文件: ${fullPath}`)
        
        // 通知父组件保存
        emit('save', fullPath)
      } catch (error) {
        console.error(`❌ 保存失败:`, error)
        alert(`保存失败: ${error.message}`)
      } finally {
        isLoading.value = false
      }
    }

    /**
     * 取消操作
     */
    const cancel = () => {
      emit('cancel')
    }

    /**
     * 监听 visible 属性，加载目录
     */
    watch(() => props.visible, (newVal) => {
      if (newVal) {
        filename.value = props.initialFilename
        currentPath.value = '/'
        loadDirectory('/')
      }
    })

    /**
     * 初始化时加载
     */
    watch(() => props.initialFilename, (newVal) => {
      filename.value = newVal
    })

    return {
      currentPath,
      filename,
      folderContents,
      isLoading,
      loadDirectory,
      handleItemDoubleClick,
      handleLocationChange,
      save,
      cancel
    }
  }
}
</script>

<style scoped>
.save-as-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1001;
}

.save-as-dialog {
  background-color: var(--modal-background);
  color: var(--text-color);
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  position: relative;
}

.dialog-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
  background-color: var(--bg-highlight-light);
}

.dialog-header h2 {
  margin: 0;
  font-size: 16px;
  color: var(--text-color);
}

.btn-close-dialog {
  background: none;
  border: none;
  font-size: 18px;
  cursor: pointer;
  color: var(--text-secondary);
  padding: 0;
}

.btn-close-dialog:hover {
  color: var(--error-color);
}

.dialog-body {
  flex: 1;
  padding: 20px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.path-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.path-area label {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-color);
  text-transform: uppercase;
}

.path-bar {
  display: flex;
  gap: 6px;
}

.path-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 12px;
  font-family: monospace;
  background-color: var(--input-background);
  color: var(--text-color);
}

.path-input:focus {
  outline: none;
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.1);
}

.btn-navigate {
  padding: 8px 12px;
  background-color: var(--accent-color);
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-navigate:hover {
  background-color: var(--accent-dark);
}

.folder-list {
  border: 1px solid var(--input-border);
  border-radius: 4px;
  background-color: var(--bg-highlight-very-light);
  max-height: 250px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.folder-item {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 13px;
}

.folder-item:last-child {
  border-bottom: none;
}

.folder-item:hover {
  background-color: var(--bg-highlight-light);
}

.folder-item.is-directory:hover {
  background-color: var(--bg-highlight-purple);
  color: var(--accent-color);
}

.item-icon {
  font-size: 14px;
  flex-shrink: 0;
}

.item-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.filename-area {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filename-area label {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-color);
  text-transform: uppercase;
}

.filename-input {
  padding: 10px 12px;
  border: 1px solid var(--input-border);
  border-radius: 4px;
  font-size: 13px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
  background-color: var(--input-background);
  color: var(--text-color);
}

.filename-input:focus {
  outline: none;
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px rgba(102, 126, 234, 0.1);
}

.file-type-hint {
  background-color: var(--bg-highlight-subtle);
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--info-color);
  border-left: 3px solid var(--info-color);
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 16px 20px;
  border-top: 1px solid var(--border-color);
  background-color: var(--bg-highlight-light);
}

.btn-cancel, .btn-save-file {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-cancel {
  background-color: var(--bg-highlight-light);
  color: var(--text-color);
  border: 1px solid var(--border-color);
}

.btn-cancel:hover {
  background-color: var(--tile-hover-background);
}

.btn-save-file {
  background-color: var(--success-color);
  color: white;
}

.btn-save-file:hover:not(:disabled) {
  background-color: var(--success-hover);
}

.btn-save-file:disabled {
  background-color: var(--border-color);
  cursor: not-allowed;
  opacity: 0.6;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

/* 滚动条样式 */
.folder-list::-webkit-scrollbar,
.dialog-body::-webkit-scrollbar {
  width: 6px;
}

.folder-list::-webkit-scrollbar-track,
.dialog-body::-webkit-scrollbar-track {
  background: var(--bg-highlight-light);
}

.folder-list::-webkit-scrollbar-thumb,
.dialog-body::-webkit-scrollbar-thumb {
  background: var(--text-secondary);
  border-radius: 3px;
}

.folder-list::-webkit-scrollbar-thumb:hover,
.dialog-body::-webkit-scrollbar-thumb:hover {
  background: var(--text-color);
}

/* 响应式 */
@media (max-width: 600px) {
  .save-as-dialog {
    width: 95%;
    max-height: 90vh;
  }

  .dialog-body {
    gap: 12px;
  }

  .folder-list {
    max-height: 200px;
  }
}
</style>
