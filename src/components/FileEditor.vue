<template>
  <div class="file-editor">
    <!-- 编辑器头部 -->
    <div class="editor-header">
      <span class="file-path">📝 {{ filePath }}</span>
      <div class="editor-actions">
        <button @click="save" class="btn-save">💾 保存 (Ctrl+S)</button>
        <button @click="$emit('close')" class="btn-close">❌ 关闭</button>
      </div>
    </div>

    <!-- 编辑器主体 -->
    <div class="editor-body">
      <textarea 
        v-model="content"
        class="editor-textarea"
        placeholder="输入文件内容..."
        @keydown.ctrl.s.prevent="save"
        @keydown.meta.s.prevent="save"
        spellcheck="false"
      ></textarea>
      
      <!-- 右侧信息面板 -->
      <div class="editor-panel">
        <div class="panel-section">
          <h3>文件信息</h3>
          <div class="info-item">
            <span>字符数:</span>
            <strong>{{ content.length }}</strong>
          </div>
          <div class="info-item">
            <span>行数:</span>
            <strong>{{ lineCount }}</strong>
          </div>
          <div class="info-item">
            <span>大小:</span>
            <strong>{{ formatSize(content.length) }}</strong>
          </div>
        </div>

        <div class="panel-section">
          <h3>快速操作</h3>
          <button @click="clearContent" class="btn-panel">🗑️ 清空内容</button>
          <button @click="copyContent" class="btn-panel">📋 复制全部</button>
          <button @click="selectAll" class="btn-panel">✓ 全选</button>
        </div>
      </div>
    </div>

    <!-- 状态栏 -->
    <div class="editor-status">
      <span v-if="saved" class="status-saved">✓ 已保存</span>
      <span v-else class="status-unsaved">⚠ 未保存的更改</span>
      <span class="status-position">行: {{ lineNumber }} | 列: {{ columnNumber }}</span>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'
import { fileAPI } from '../api/client.js'

export default {
  props: {
    filePath: String,
    fileContent: String
  },
  emits: ['save', 'close'],
  setup(props, { emit }) {
    const content = ref(props.fileContent || '')
    const saved = ref(true)
    const lineNumber = ref(1)
    const columnNumber = ref(1)

    const lineCount = computed(() => {
      return content.value.split('\n').length
    })

    watch(() => props.fileContent, (newContent) => {
      content.value = newContent
      saved.value = true
    })

    watch(content, () => {
      saved.value = false
    })

    const save = async () => {
      emit('save', content.value)
      saved.value = true
    }

    const clearContent = () => {
      if (confirm('确定要清空所有内容吗？')) {
        content.value = ''
      }
    }

    const copyContent = () => {
      navigator.clipboard.writeText(content.value).then(() => {
        alert('已复制到剪贴板')
      })
    }

    const selectAll = () => {
      // 在 Vue 中，我们需要等待下一个 DOM 更新后再选中
      setTimeout(() => {
        const textarea = document.querySelector('.editor-textarea')
        if (textarea) textarea.select()
      }, 0)
    }

    const formatSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    const updatePosition = (event) => {
      const textarea = event.target
      const text = textarea.value
      const pos = textarea.selectionStart
      
      const lines = text.substring(0, pos).split('\n')
      lineNumber.value = lines.length
      columnNumber.value = pos - text.substring(0, pos).lastIndexOf('\n')
    }

    return {
      content,
      saved,
      lineNumber,
      columnNumber,
      lineCount,
      save,
      clearContent,
      copyContent,
      selectAll,
      formatSize,
      updatePosition
    }
  }
}
</script>

<style scoped>
.file-editor {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--bg-secondary);
  color: var(--text-primary);
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background-color: var(--bg-tertiary);
  border-bottom: 1px solid var(--border-color);
  gap: 16px;
  color: var(--text-primary);
}

.file-path {
  font-size: 13px;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.editor-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.btn-save, .btn-close {
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-save {
  background-color: #4caf50;
  color: white;
}

.btn-save:hover {
  background-color: #45a049;
}

.btn-close {
  background-color: #f44336;
  color: white;
}

.btn-close:hover {
  background-color: #da190b;
}

.editor-body {
  display: flex;
  flex: 1;
  gap: 0;
  overflow: hidden;
}

.editor-textarea {
  flex: 1;
  padding: 16px;
  border: none;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
  font-size: 13px;
  line-height: 1.6;
  resize: none;
  outline: none;
  background-color: var(--bg-secondary);
  color: var(--text-primary);
  white-space: pre;
  overflow-wrap: normal;
}

.editor-textarea::placeholder {
  color: var(--text-tertiary);
}

.editor-panel {
  width: 200px;
  padding: 12px;
  background-color: var(--bg-tertiary);
  border-left: 1px solid var(--border-color);
  overflow-y: auto;
  color: var(--text-primary);
}

.panel-section {
  margin-bottom: 16px;
}

.panel-section h3 {
  margin: 0 0 8px 0;
  font-size: 12px;
  color: #667eea;
  text-transform: uppercase;
  font-weight: 600;
}

.info-item {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.info-item strong {
  color: var(--text-primary);
  font-weight: 600;
}

.btn-panel {
  width: 100%;
  padding: 8px;
  margin-bottom: 6px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-secondary);
  border-radius: 3px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
  color: var(--text-primary);
}

.btn-panel:hover {
  background-color: rgba(102, 126, 234, 0.15);
  border-color: #667eea;
  color: #667eea;
}

.editor-status {
  display: flex;
  justify-content: space-between;
  padding: 6px 16px;
  background-color: var(--bg-tertiary);
  border-top: 1px solid var(--border-color);
  font-size: 11px;
  color: var(--text-secondary);
}

.status-saved {
  color: #4caf50;
  font-weight: 600;
}

.status-unsaved {
  color: #ff9800;
  font-weight: 600;
}

.status-position {
  color: #999;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .editor-panel {
    display: none;
  }

  .editor-body {
    flex-direction: column;
  }
}
</style>
