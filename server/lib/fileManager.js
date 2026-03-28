import fs from 'fs-extra'
import path from 'path'
import { v4 as uuid } from 'uuid'
import chokidar from 'chokidar'

class FileManager {
  constructor(basePath) {
    this.basePath = path.resolve(basePath)
    
    // 确保基础路径存在
    if (!fs.existsSync(this.basePath)) {
      fs.ensureDirSync(this.basePath)
    }

    // 初始化文件监听器
    this.watchers = new Map()
    this.fileWatcher = null
    this.initFileWatcher()
  }

  /**
   * 初始化文件变化监听器
   */
  initFileWatcher() {
    this.fileWatcher = chokidar.watch(this.basePath, {
      ignored: /(^|[\/\\])\.|node_modules/,
      persistent: true,
      awaitWriteFinish: {
        stabilityThreshold: 100,
        pollInterval: 100
      }
    })

    this.fileWatcher.on('add', (filePath) => {
      this.emitChange('add', filePath)
    })

    this.fileWatcher.on('change', (filePath) => {
      this.emitChange('change', filePath)
    })

    this.fileWatcher.on('unlink', (filePath) => {
      this.emitChange('delete', filePath)
    })

    this.fileWatcher.on('addDir', (dirPath) => {
      this.emitChange('addDir', dirPath)
    })

    this.fileWatcher.on('unlinkDir', (dirPath) => {
      this.emitChange('deleteDir', dirPath)
    })
  }

  /**
   * 触发文件变化事件
   */
  emitChange(event, filePath) {
    this.watchers.forEach((callback) => {
      callback({
        event,
        path: this.getRelativePath(filePath),
        timestamp: Date.now()
      })
    })
  }

  /**
   * 订阅文件变化
   */
  onFileChange(callback) {
    const watcherId = uuid()
    this.watchers.set(watcherId, callback)
    return watcherId
  }

  /**
   * 取消订阅
   */
  offFileChange(watcherId) {
    this.watchers.delete(watcherId)
  }

  /**
   * 获取相对路径
   */
  getRelativePath(fullPath) {
    return '/' + path.relative(this.basePath, fullPath).split(path.sep).join('/')
  }

  /**
   * 获取完整路径
   */
  getFullPath(relativePath) {
    const normalized = relativePath.split('/').join(path.sep)
    const fullPath = path.resolve(this.basePath, normalized.startsWith(path.sep) ? normalized.slice(1) : normalized)
    
    // 安全检查：确保路径在基础路径内
    if (!fullPath.startsWith(this.basePath)) {
      throw new Error('访问被拒绝：文件在共享目录外')
    }
    
    return fullPath
  }

  /**
   * 列出目录内容
   */
  async listDirectory(dirPath = '/') {
    try {
      const fullPath = this.getFullPath(dirPath)
      
      if (!fs.existsSync(fullPath)) {
        return { files: [] }
      }

      const entries = fs.readdirSync(fullPath, { withFileTypes: true })
      const files = entries.map(entry => {
        const entryPath = path.join(fullPath, entry.name)
        const stats = fs.statSync(entryPath)
        
        return {
          name: entry.name,
          path: this.getRelativePath(entryPath),
          type: entry.isDirectory() ? 'directory' : 'file',
          size: stats.size,
          modified: stats.mtimeMs,
          created: stats.birthtimeMs
        }
      })

      return { files }
    } catch (error) {
      throw new Error(`列出目录失败: ${error.message}`)
    }
  }

  /**
   * 读取文件内容
   */
  async readFile(filePath) {
    try {
      const fullPath = this.getFullPath(filePath)
      
      if (!fs.existsSync(fullPath)) {
        throw new Error('文件不存在')
      }

      // 检查文件是否是文本文件
      const isTextFile = (path) => {
        const textExts = ['.txt', '.md', '.json', '.js', '.ts', '.html', '.css', '.py', '.java', '.c', '.cpp', '.sql', '.xml', '.yaml', '.yml', '.sh', '.bash', '.log']
        const ext = path.substring(path.lastIndexOf('.')).toLowerCase()
        return textExts.includes(ext)
      }

      let content
      if (isTextFile(fullPath)) {
        // 文本文件：使用UTF-8编码
        content = fs.readFileSync(fullPath, 'utf-8')
        return {
          path: filePath,
          content,
          size: Buffer.byteLength(content, 'utf-8'),
          encoding: 'utf-8'
        }
      } else {
        // 二进制文件：返回Base64编码
        const buffer = fs.readFileSync(fullPath)
        const base64Content = buffer.toString('base64')
        return {
          path: filePath,
          content: base64Content,
          size: buffer.length,
          encoding: 'base64'
        }
      }
    } catch (error) {
      throw new Error(`读取文件失败: ${error.message}`)
    }
  }

  /**
   * 写入文件内容
   */
  async writeFile(filePath, content) {
    try {
      const fullPath = this.getFullPath(filePath)
      
      // 确保父目录存在
      fs.ensureDirSync(path.dirname(fullPath))
      
      fs.writeFileSync(fullPath, content, 'utf-8')
      
      return {
        path: filePath,
        size: Buffer.byteLength(content, 'utf-8'),
        saved: true
      }
    } catch (error) {
      throw new Error(`写入文件失败: ${error.message}`)
    }
  }

  /**
   * 上传文件
   */
  async uploadFile(dirPath = '/', fileName, fileContent) {
    try {
      const fullDirPath = this.getFullPath(dirPath)
      fs.ensureDirSync(fullDirPath)
      
      const fullFilePath = path.join(fullDirPath, fileName)
      
      // 确保文件不会覆盖目录
      if (fs.existsSync(fullFilePath) && fs.statSync(fullFilePath).isDirectory()) {
        throw new Error('同名目录已存在')
      }

      fs.writeFileSync(fullFilePath, fileContent)
      
      return {
        path: this.getRelativePath(fullFilePath),
        size: fileContent.length,
        uploaded: true
      }
    } catch (error) {
      throw new Error(`上传文件失败: ${error.message}`)
    }
  }

  /**
   * 创建文件夹
   */
  async createDirectory(dirPath = '/', folderName) {
    try {
      const fullPath = this.getFullPath(dirPath)
      const newFolderPath = path.join(fullPath, folderName)
      
      if (fs.existsSync(newFolderPath)) {
        throw new Error('文件夹已存在')
      }

      fs.ensureDirSync(newFolderPath)
      
      return {
        path: this.getRelativePath(newFolderPath),
        created: true
      }
    } catch (error) {
      throw new Error(`创建文件夹失败: ${error.message}`)
    }
  }

  /**
   * 删除文件或文件夹
   */
  async deleteItem(itemPath) {
    try {
      const fullPath = this.getFullPath(itemPath)
      
      if (!fs.existsSync(fullPath)) {
        throw new Error('文件或文件夹不存在')
      }

      if (fs.statSync(fullPath).isDirectory()) {
        fs.removeSync(fullPath)
      } else {
        fs.unlinkSync(fullPath)
      }
      
      return {
        path: itemPath,
        deleted: true
      }
    } catch (error) {
      throw new Error(`删除失败: ${error.message}`)
    }
  }

  /**
   * 获取文件统计信息
   */
  async getStats(itemPath) {
    try {
      const fullPath = this.getFullPath(itemPath)
      
      if (!fs.existsSync(fullPath)) {
        throw new Error('文件或文件夹不存在')
      }

      const stats = fs.statSync(fullPath)
      
      return {
        path: itemPath,
        name: path.basename(fullPath),
        type: stats.isDirectory() ? 'directory' : 'file',
        size: stats.size,
        modified: stats.mtimeMs,
        created: stats.birthtimeMs,
        isDirectory: stats.isDirectory()
      }
    } catch (error) {
      throw new Error(`获取统计信息失败: ${error.message}`)
    }
  }

  /**
   * 清理资源
   */
  destroy() {
    if (this.fileWatcher) {
      this.fileWatcher.close()
    }
    this.watchers.clear()
  }
}

export default FileManager
