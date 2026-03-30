<template>
  <div class="search-page">
    <!-- 搜索头部 -->
    <div class="search-header">
      <div class="search-input-container">
        <input 
          v-model="searchQuery"
          @keyup.enter="performSearch"
          placeholder="搜索文件路径、文件名...（Enter 搜索）"
          class="search-input"
          type="text"
          autofocus
        >
        <button @click="performSearch" class="btn-search">
          🔍 搜索
        </button>
        <button v-if="searchQuery" @click="clearSearch" class="btn-clear">
          ✕ 清除
        </button>
      </div>
      <div v-if="lastSearch" class="search-info">
        <span class="search-stats">
          找到 <strong>{{ searchResults.length }}</strong> 个结果
          <span v-if="isSearchLimited" class="limited">(显示前 50 个)</span>
        </span>
      </div>
    </div>

    <!-- 搜索结果 -->
    <div class="search-results">
      <!-- 加载中 -->
      <div v-if="isSearching" class="search-loading">
        <div class="spinner"></div>
        <p>正在搜索中...</p>
      </div>

      <!-- 没有搜索 -->
      <div v-else-if="!lastSearch" class="search-empty">
        <p>🔍 输入关键词开始搜索</p>
        <p class="hint">支持搜索文件名、路径和文件类型</p>
      </div>

      <!-- 无搜索结果 -->
      <div v-else-if="searchResults.length === 0" class="search-empty">
        <p>😞 未找到匹配的文件</p>
        <p class="hint">尝试使用不同的关键词</p>
      </div>

      <!-- 搜索结果列表 -->
      <div v-else class="results-list">
        <div 
          v-for="result in searchResults"
          :key="result.path"
          class="result-item"
          :class="{ 'is-directory': result.isDirectory }"
          @click="handleResultClick(result)"
        >
          <!-- 文件图标 -->
          <span class="result-icon">
            {{ result.isDirectory ? '📁' : result.type }}
          </span>

          <!-- 文件信息 -->
          <div class="result-info">
            <div class="result-name">
              {{ result.name }}
              <span v-if="result.isDirectory" class="badge-dir">目录</span>
            </div>
            <div class="result-path">{{ result.path }}</div>
          </div>

          <!-- 文件大小 -->
          <div v-if="!result.isDirectory" class="result-size">
            {{ formatSize(result.size) }}
          </div>

          <!-- 修改时间 -->
          <div class="result-time">
            {{ formatTime(result.modified) }}
          </div>

          <!-- 操作按钮 -->
          <div class="result-actions">
            <button 
              v-if="isPreviewable(result.name) && !result.isDirectory"
              @click.stop="previewResult(result)"
              class="btn-preview"
              title="预览"
            >
              👁️
            </button>
            <button 
              @click.stop="openResult(result)"
              class="btn-open"
              title="打开"
            >
              ↗️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 搜索提示 -->
    <div v-if="!lastSearch" class="search-tips">
      <div class="tips-section">
        <h4>💡 搜索技巧</h4>
        <ul>
          <li>输入文件名：<code>photo</code> → 搜索所有名含"photo"的文件</li>
          <li>输入扩展名：<code>.pdf</code> → 搜索所有 PDF 文件</li>
          <li>执行搜索后可预览和打开文件</li>
          <li>搜索结果按相关性排序</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue'
import { searchAPI } from '../api/client.js'
import { notifyError, notifyInfo } from '../api/notification.js'

export default {
  name: 'SearchPage',
  props: {
    onNavigate: Function,
    onOpenFile: Function,
    onPreviewFile: Function
  },
  emits: ['navigate', 'open-file', 'preview-file'],
  setup(props, { emit }) {
    const searchQuery = ref('')
    const searchResults = ref([])
    const isSearching = ref(false)
    const lastSearch = ref(null)
    const isSearchLimited = ref(false)

    /**
     * 执行搜索
     */
    const performSearch = async () => {
      const keyword = searchQuery.value.trim()
      if (!keyword) {
        notifyInfo('请输入搜索关键词', '可按文件名、路径或扩展名搜索')
        return
      }

      isSearching.value = true
      lastSearch.value = keyword

      try {
        console.log(`🔍 正在搜索: ${keyword}`)
        const res = await searchAPI.search(keyword, 50)
        
        searchResults.value = res.data.results || []
        isSearchLimited.value = res.data.limited || false

        if (searchResults.value.length === 0) {
          notifyInfo('未找到匹配文件', '尝试使用不同关键词或输入扩展名')
        }
        
        console.log(`✅ 搜索结果: ${searchResults.value.length} 个文件`)
      } catch (error) {
        console.error('❌ 搜索失败:', error)
        notifyError('搜索失败', error?.response?.data?.error || error?.message || '未知错误')
        searchResults.value = []
      } finally {
        isSearching.value = false
      }
    }

    /**
     * 清除搜索
     */
    const clearSearch = () => {
      searchQuery.value = ''
      searchResults.value = []
      lastSearch.value = null
    }

    /**
     * 处理结果点击
     */
    const handleResultClick = (result) => {
      if (result.isDirectory) {
        openResult(result)
      }
    }

    /**
     * 打开文件或目录
     */
    const openResult = (result) => {
      if (result.isDirectory) {
        emit('navigate', result.path)
      } else {
        emit('open-file', result.path)
      }
    }

    /**
     * 预览文件
     */
    const previewResult = (result) => {
      emit('preview-file', {
        path: result.path,
        name: result.name,
        size: result.size
      })
    }

    /**
     * 判断是否可预览
     */
    const isPreviewable = (fileName) => {
      const previewableExtensions = [
        'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
        'mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv',
        'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma',
        'pdf'
      ]
      const ext = fileName.split('.').pop().toLowerCase()
      return previewableExtensions.includes(ext)
    }

    /**
     * 格式化文件大小
     */
    const formatSize = (bytes) => {
      if (bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    /**
     * 格式化时间
     */
    const formatTime = (dateTime) => {
      const date = new Date(dateTime)
      const now = new Date()
      const diff = now - date

      // 同一天
      if (date.toDateString() === now.toDateString()) {
        return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      }

      // 不同天
      return date.toLocaleDateString('zh-CN')
    }

    return {
      searchQuery,
      searchResults,
      isSearching,
      lastSearch,
      isSearchLimited,
      performSearch,
      clearSearch,
      handleResultClick,
      openResult,
      previewResult,
      isPreviewable,
      formatSize,
      formatTime
    }
  }
}
</script>

<style scoped>
.search-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--bg-primary);
  color: var(--text-primary);
  overflow: hidden;
}

.search-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 20px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.1);
}

.search-input-container {
  display: flex;
  gap: 8px;
  align-items: center;
}

.search-input {
  flex: 1;
  padding: 12px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  outline: none;
  transition: all 0.2s ease;
}

.search-input:focus {
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.2);
}

.btn-search,
.btn-clear {
  padding: 10px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition: all 0.2s ease;
}

.btn-search {
  background-color: rgba(255, 255, 255, 0.3);
  color: white;
}

.btn-search:hover {
  background-color: rgba(255, 255, 255, 0.5);
}

.btn-clear {
  background-color: rgba(255, 255, 255, 0.2);
  color: white;
  padding: 10px 12px;
}

.btn-clear:hover {
  background-color: rgba(255, 255, 255, 0.3);
}

.search-info {
  margin-top: 12px;
  font-size: 13px;
  opacity: 0.9;
}

.search-stats strong {
  font-size: 15px;
  font-weight: 600;
}

.limited {
  opacity: 0.8;
  font-size: 12px;
}

.search-results {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
}

.search-loading,
.search-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #999;
  text-align: center;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid #e0e0e0;
  border-top: 3px solid #667eea;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.search-empty p {
  margin: 8px 0;
}

.search-empty .hint {
  font-size: 12px;
  color: #bbb;
}

.results-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: var(--bg-secondary);
  border-radius: 6px;
  border: 1px solid var(--border-color);
  cursor: pointer;
  transition: all 0.2s ease;
  color: var(--text-primary);
}

.result-item:hover {
  box-shadow: 0 2px 8px var(--shadow-color);
  border-color: #667eea;
}

.result-item.is-directory:hover {
  background-color: rgba(102, 126, 234, 0.1);
}

.result-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.result-info {
  flex: 1;
  min-width: 0;
}

.result-name {
  font-weight: 600;
  font-size: 13px;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 8px;
}

.badge-dir {
  font-size: 10px;
  background-color: rgba(102, 126, 234, 0.15);
  color: #667eea;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 600;
}

.result-path {
  font-size: 12px;
  color: var(--text-tertiary);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-size {
  font-size: 12px;
  color: #999;
  min-width: 60px;
  text-align: right;
}

.result-time {
  font-size: 11px;
  color: #bbb;
  min-width: 70px;
  text-align: right;
}

.result-actions {
  display: flex;
  gap: 6px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.result-item:hover .result-actions {
  opacity: 1;
}

.btn-preview,
.btn-open {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.btn-preview:hover,
.btn-open:hover {
  background-color: rgba(102, 126, 234, 0.1);
}

.search-tips {
  padding: 20px;
  background: var(--bg-secondary);
  border-top: 1px solid var(--border-color);
  margin-top: auto;
  color: var(--text-primary);
}

.tips-section h4 {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: var(--text-primary);
}

.tips-section ul {
  list-style: none;
  padding: 0;
  margin: 0;
  font-size: 12px;
  line-height: 1.8;
  color: var(--text-secondary);
}

.tips-section li {
  margin-bottom: 8px;
}

code {
  background-color: var(--bg-tertiary);
  padding: 2px 6px;
  border-radius: 3px;
  font-family: monospace;
  color: var(--text-primary);
}

/* 响应式设计 */
@media (max-width: 768px) {
  .search-header {
    padding: 12px;
  }

  .search-input-container {
    flex-direction: column;
  }

  .search-input {
    width: 100%;
  }

  .search-results {
    padding: 12px;
  }

  .result-item {
    flex-direction: column;
    align-items: flex-start;
  }

  .result-size,
  .result-time {
    width: 100%;
    text-align: left;
  }

  .result-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
