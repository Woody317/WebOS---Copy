<template>
  <div class="settings">
    <div class="settings-container">
      <div class="settings-section">
        <h2>⚙️ 系统设置</h2>
      </div>

      <div class="settings-section">
        <h3>📁 共享文件夹</h3>
        <div class="setting-item">
          <label>当前位置:</label>
          <div class="folder-path">{{ selectedPath || '未设置' }}</div>
        </div>
        <button v-if="isElectron" @click="changePath" class="btn-change">
          📂 更改文件夹
        </button>
        <p class="hint">所有文件将从此位置读取和写入。</p>
      </div>

      <div class="settings-section">
        <h3>🌐 网络设置</h3>
        <div class="setting-item">
          <label>访问地址:</label>
          <code>{{ accessUrl }}</code>
          <button @click="copyUrl" class="btn-copy">📋 复制</button>
        </div>
        <div class="setting-item">
          <label>本地局域网:</label>
          <code>{{ lanUrl }}</code>
        </div>
        <p class="hint">使用这些地址在手机或其他电脑上访问共享系统。</p>

        <!-- 二维码部分 -->
        <div v-if="qrcodeUrl" class="qrcode-section">
          <h4>📲 二维码扫描</h4>
          <div class="qrcode-display">
            <img :src="qrcodeUrl" alt="QR Code" class="qrcode-img">
            <p class="qrcode-hint">用手机扫描二维码快速访问</p>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <h3>📊 系统信息</h3>
        <div class="setting-item">
          <span class="label">应用版本:</span>
          <span class="value">1.0.0</span>
        </div>
        <div class="setting-item">
          <span class="label">运行环境:</span>
          <span class="value">{{ isElectron ? 'Electron (桌面应用)' : '浏览器' }}</span>
        </div>
        <div class="setting-item">
          <span class="label">技术栈:</span>
          <span class="value">Vue 3 + Express + Electron</span>
        </div>
      </div>

      <div class="settings-section">
        <h3>ℹ️ 使用说明</h3>
        <div class="help-content">
          <h4>主要功能:</h4>
          <ul>
            <li><strong>文件浏览:</strong> 浏览、上传、下载共享文件夹中的文件</li>
            <li><strong>文本编辑:</strong> 直接在浏览器中编辑文本文件</li>
            <li><strong>局域网共享:</strong> 手机可通过输入电脑 IP 地址访问</li>
            <li><strong>实时同步:</strong> 文件更改实时显示在所有连接的设备上</li>
          </ul>

          <h4>手机访问方式:</h4>
          <ol>
            <li>确保手机和电脑在同一局域网内</li>
            <li>在手机浏览器中输入: <code>{{ accessUrl }}</code></li>
            <li>或扫描二维码进行访问</li>
            <li>使用体验与电脑版完全相同</li>
          </ol>

          <h4>文件操作:</h4>
          <ul>
            <li>📤 上传: 点击上传按钮或拖拽文件到指定区域</li>
            <li>💾 编辑: 双击文本文件或点击编辑按钮</li>
            <li>⬇️ 下载: 右键点击下载按钮或使用下载功能</li>
            <li>🗑️ 删除: 点击删除按钮（建议谨慎操作）</li>
          </ul>
        </div>
      </div>

      <div class="settings-section">
        <h3>⚡ 快速提示</h3>
        <div class="tips">
          <div class="tip">
            <strong>💡 提示 1:</strong> 电脑关机后，手机无法访问共享系统，这是设计特性。
          </div>
          <div class="tip">
            <strong>💡 提示 2:</strong> 支持同时连接多个设备，文件更改会实时同步。
          </div>
          <div class="tip">
            <strong>💡 提示 3:</strong> 编辑文本文件时，使用 Ctrl+S (Mac: Cmd+S) 快速保存。
          </div>
          <div class="tip">
            <strong>💡 提示 4:</strong> 建议为不同类型的共享内容创建子文件夹，方便管理。
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { serverAPI } from '../api/client.js'

export default {
  props: {
    selectedPath: String,
    isElectron: Boolean
  },
  emits: ['change-path'],
  setup(props, { emit }) {
    const serverInfo = ref(null)
    const qrcodeUrl = ref(null)

    const accessUrl = computed(() => {
      if (serverInfo.value) {
        return `http://${serverInfo.value.ip}:${serverInfo.value.port}`
      }
      return 'http://localhost:3000'
    })

    const lanUrl = computed(() => {
      if (serverInfo.value) {
        return `http://${serverInfo.value.hostname}.local:${serverInfo.value.port}`
      }
      return 'http://computer.local:3000'
    })

    const changePath = async () => {
      if (props.isElectron && window.electron) {
        emit('change-path', null)
      }
    }

    const copyUrl = () => {
      navigator.clipboard.writeText(accessUrl.value).then(() => {
        alert('已复制到剪贴板: ' + accessUrl.value)
      }).catch(() => {
        alert('复制失败，请手动复制: ' + accessUrl.value)
      })
    }

    // 获取服务器信息
    onMounted(async () => {
      try {
        if (props.isElectron && window.electron) {
          serverInfo.value = await window.electron.getServerInfo()
        } else {
          const res = await serverAPI.getInfo()
          serverInfo.value = res.data
        }

        // 生成二维码
        if (accessUrl.value && accessUrl.value !== 'http://localhost:3000') {
          qrcodeUrl.value = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(accessUrl.value)}`
        } else {
          // 本地测试的二维码
          const localUrl = window.location.origin
          qrcodeUrl.value = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(localUrl)}`
        }
      } catch (error) {
        console.error('获取服务器信息失败:', error)
      }
    })

    return {
      serverInfo,
      accessUrl,
      lanUrl,
      qrcodeUrl,
      changePath,
      copyUrl
    }
  }
}
</script>

<style scoped>
.settings {
  height: 100%;
  overflow-y: auto;
  background-color: #fafafa;
  padding: 0;
}

.settings-container {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.settings-section {
  background-color: white;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.settings-section h2 {
  margin: 0 0 16px 0;
  font-size: 24px;
  color: #333;
}

.settings-section h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
  color: #667eea;
  border-bottom: 2px solid #e8eaf6;
  padding-bottom: 8px;
}

.settings-section h4 {
  margin: 12px 0 8px 0;
  font-size: 13px;
  color: #333;
}

.setting-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 13px;
}

.setting-item label,
.label {
  font-weight: 500;
  color: #666;
  min-width: 100px;
}

.folder-path,
code {
  flex: 1;
  padding: 8px 12px;
  background-color: #f5f5f5;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 12px;
  color: #333;
  word-break: break-all;
}

code {
  background-color: #fff3cd;
  border: 1px solid #ffc107;
  color: #856404;
}

.btn-change,
.btn-copy {
  padding: 6px 12px;
  background-color: #667eea;
  border: none;
  border-radius: 4px;
  color: white;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s ease;
}

.btn-change:hover,
.btn-copy:hover {
  background-color: #5568d3;
}

.hint {
  margin: 8px 0 0 0;
  font-size: 12px;
  color: #999;
  font-style: italic;
}

.value {
  flex: 1;
  color: #333;
}

.help-content ul,
.help-content ol {
  margin: 8px 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.6;
}

.help-content li {
  margin-bottom: 6px;
}

.tips {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tip {
  padding: 12px;
  background-color: #f0f7ff;
  border-left: 3px solid #667eea;
  border-radius: 4px;
  font-size: 12px;
  line-height: 1.6;
}

.tip strong {
  color: #667eea;
}

/* 二维码样式 */
.qrcode-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e8eaf6;
}

.qrcode-section h4 {
  margin-top: 0;
}

.qrcode-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background-color: #f9f9f9;
  border-radius: 8px;
  border: 1px solid #e8eaf6;
}

.qrcode-img {
  width: 180px;
  height: 180px;
  border: 2px solid #667eea;
  border-radius: 8px;
  padding: 8px;
  background-color: white;
}

.qrcode-hint {
  margin: 0;
  font-size: 12px;
  color: #999;
  text-align: center;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .settings-container {
    padding: 12px;
  }

  .settings-section {
    padding: 12px;
    margin-bottom: 12px;
  }

  .setting-item {
    flex-direction: column;
    align-items: flex-start;
  }

  .setting-item label,
  .label {
    min-width: auto;
  }

  .folder-path,
  code {
    width: 100%;
  }
}
</style>
