<template>
  <div class="file-preview-container">
    <!-- 预览导航栏 -->
    <div class="preview-header">
      <button class="btn-back" @click="$emit('close')" title="返回">
        <span>← 返回</span>
      </button>
      <h2 class="preview-title">{{ fileName }}</h2>
      <div class="preview-actions">
        <button class="btn-action" @click="downloadFile" title="下载">
          ⬇️ 下载
        </button>
        <button class="btn-action" @click="toggleFullscreen" title="全屏">
          {{ isFullscreen ? '✕ 退出全屏' : '⛶ 全屏' }}
        </button>
      </div>
    </div>

    <!-- 预览内容区 -->
    <div class="preview-content" :class="{ fullscreen: isFullscreen }">
      <!-- 图片预览 -->
      <div v-if="isImage" class="image-preview">
        <img :src="fileUrl" :alt="fileName" />
        <div class="image-info">
          <p>{{ fileName }}</p>
          <p class="info-text">图片大小: {{ fileSize }}</p>
        </div>
      </div>

      <!-- 视频预览 -->
      <div v-if="isVideo" class="video-preview">
        <video 
          :src="fileUrl" 
          controls 
          autoplay
          class="video-player"
          @fullscreenchange="isFullscreen = true"
        >
          您的浏览器不支持视频播放
        </video>
      </div>

      <!-- 音频预览 -->
      <div v-if="isAudio" class="audio-preview">
        <div class="audio-player">
          <div class="audio-icon">🎵</div>
          <audio 
            :src="fileUrl" 
            controls 
            class="audio-control"
          >
            您的浏览器不支持音频播放
          </audio>
        </div>
        <p class="file-name">{{ fileName }}</p>
      </div>

      <!-- PDF 预览 -->
      <div v-if="isPdf" class="pdf-preview">
        <iframe 
          :src="`${fileUrl}#toolbar=1&navpanes=0&scrollbar=1`"
          class="pdf-viewer"
          title="PDF 预览"
        ></iframe>
      </div>

      <!-- 加载中 -->
      <div v-if="isLoading" class="loading-state">
        <div class="spinner"></div>
        <p>正在加载...</p>
      </div>

      <!-- 加载错误 -->
      <div v-if="error" class="error-state">
        <p>❌ {{ error }}</p>
      </div>
    </div>

    <!-- 预览页脚 -->
    <div class="preview-footer">
      <span class="file-info">
        类型: {{ fileType.toUpperCase() }} | 大小: {{ fileSize }}
      </span>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { getToken } from '../api/client.js'

export default {
  name: 'FilePreview',
  props: {
    filePath: {
      type: String,
      required: true
    },
    fileName: {
      type: String,
      required: true
    },
    fileSize: {
      type: String,
      default: '未知'
    }
  },
  emits: ['close'],
  setup(props) {
    const isFullscreen = ref(false)
    const isLoading = ref(false)
    const error = ref(null)

    // 从 API 获取文件 URL（带token参数）
    const fileUrl = computed(() => {
      const token = getToken()
      const apiBase = import.meta.env.DEV 
        ? `http://${window.location.hostname}:3000/api`
        : '/api'
      
      let baseUrl = `${apiBase}/files/download?path=${encodeURIComponent(props.filePath)}`
      
      // 预览模式下添加 inline=true 参数
      // 可预览的文件类型列表
      const previewableExtensions = [
        'pdf', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp',
        'mp4', 'webm', 'mov', 'mp3', 'wav', 'flac', 'aac'
      ]
      const ext = props.fileName.split('.').pop().toLowerCase()
      
      if (previewableExtensions.includes(ext)) {
        baseUrl += '&inline=true'
      }
      
      // 添加token参数确保认证
      return token ? `${baseUrl}&token=${encodeURIComponent(token)}` : baseUrl
    })

    // 获取文件扩展名
    const fileType = computed(() => {
      return props.fileName.split('.').pop().toLowerCase()
    })

    // 检查文件类型
    const isImage = computed(() => {
      const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp']
      return imageTypes.includes(fileType.value)
    })

    const isVideo = computed(() => {
      const videoTypes = ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv']
      return videoTypes.includes(fileType.value)
    })

    const isAudio = computed(() => {
      const audioTypes = ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'wma']
      return audioTypes.includes(fileType.value)
    })

    const isPdf = computed(() => {
      return fileType.value === 'pdf'
    })

    /**
     * 切换全屏
     */
    const toggleFullscreen = () => {
      const element = document.querySelector('.preview-content')
      if (!document.fullscreenElement) {
        element.requestFullscreen().catch(err => {
          console.error(`请求全屏失败: ${err.message}`)
        })
      } else {
        document.exitFullscreen()
      }
      isFullscreen.value = !isFullscreen.value
    }

    /**
     * 下载文件
     */
    const downloadFile = () => {
      const link = document.createElement('a')
      link.href = fileUrl.value
      link.download = props.fileName
      link.click()
    }

    onMounted(() => {
      console.log(`📖 预览文件: ${props.fileName} (${fileType.value})`)
    })

    return {
      isFullscreen,
      isLoading,
      error,
      fileUrl,
      fileType,
      isImage,
      isVideo,
      isAudio,
      isPdf,
      toggleFullscreen,
      downloadFile
    }
  }
}
</script>

<style scoped>
.file-preview-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #000;
  color: #fff;
}

/* 预览头部 */
.preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px;
  background: rgba(0, 0, 0, 0.8);
  border-bottom: 1px solid #333;
  z-index: 100;
}

.btn-back {
  background: none;
  border: none;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
  padding: 8px 12px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.btn-back:hover {
  background: rgba(255, 255, 255, 0.1);
}

.preview-title {
  flex: 1;
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-actions {
  display: flex;
  gap: 8px;
}

.btn-action {
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.3);
  color: #fff;
  padding: 8px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s ease;
}

.btn-action:hover {
  background: rgba(255, 255, 255, 0.2);
  border-color: rgba(255, 255, 255, 0.5);
}

/* 预览内容区 */
.preview-content {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
  padding: 20px;
  position: relative;
}

.preview-content.fullscreen {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100vw;
  height: 100vh;
  padding: 0;
  z-index: 9999;
}

/* 图片预览 */
.image-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  max-width: 100%;
}

.image-preview img {
  max-width: 90%;
  max-height: 80vh;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  object-fit: contain;
}

.image-info {
  text-align: center;
  color: #aaa;
}

.image-info p {
  margin: 4px 0;
}

.info-text {
  font-size: 12px;
  color: #888;
}

/* 视频预览 */
.video-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.video-player {
  max-width: 90%;
  max-height: 90%;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
}

/* 音频预览 */
.audio-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  padding: 40px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
}

.audio-player {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.audio-icon {
  font-size: 48px;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.1);
  }
}

.audio-control {
  width: 400px;
  max-width: 100%;
}

.file-name {
  margin: 0;
  font-size: 14px;
  color: #aaa;
}

/* PDF 预览 */
.pdf-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pdf-viewer {
  width: 100%;
  height: 100%;
  border: none;
  border-radius: 8px;
}

/* 加载状态 */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  color: #aaa;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(255, 255, 255, 0.3);
  border-top: 3px solid #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

/* 错误状态 */
.error-state {
  padding: 20px;
  background: rgba(255, 0, 0, 0.1);
  border: 1px solid rgba(255, 0, 0, 0.3);
  border-radius: 8px;
  color: #ff6b6b;
  text-align: center;
}

/* 预览页脚 */
.preview-footer {
  padding: 12px 16px;
  background: rgba(0, 0, 0, 0.8);
  border-top: 1px solid #333;
  font-size: 12px;
  color: #888;
  text-align: center;
}

.file-info {
  display: inline-block;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .preview-header {
    flex-wrap: wrap;
  }

  .preview-title {
    width: 100%;
    order: 2;
  }

  .btn-back {
    order: 1;
  }

  .preview-actions {
    order: 3;
    width: 100%;
    justify-content: center;
  }

  .audio-control {
    width: 100%;
  }

  .image-preview img {
    max-width: 100%;
  }
}
</style>
