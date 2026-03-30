import express from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs-extra'
import FileManager from '../lib/fileManager.js'
import { authenticate } from '../middleware/auth.js'

const router = express.Router()
let fileManager = null

const INTERNAL_SYSTEM_DIR = '/.webos-system'
const WALLPAPER_PREFIX = 'desktop-wallpaper'
const ALLOWED_WALLPAPER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif'])
const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/bmp': '.bmp',
  'image/gif': '.gif'
}

// 动态初始化文件管理器
export default (sharedPath) => {
  fileManager = new FileManager(sharedPath)

  const normalizeVirtualPath = (rawPath) => {
    const normalizedPath = String(rawPath || '').replace(/\\/g, '/')
    return normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`
  }

  const isInternalPath = (rawPath) => {
    const normalized = normalizeVirtualPath(rawPath).toLowerCase()
    const internalLower = INTERNAL_SYSTEM_DIR.toLowerCase()
    return normalized === internalLower || normalized.startsWith(`${internalLower}/`)
  }

  const getInternalDirFullPath = () => {
    return fileManager.getFullPath(INTERNAL_SYSTEM_DIR)
  }

  const getCurrentWallpaperFileName = () => {
    const dirPath = getInternalDirFullPath()
    if (!fs.existsSync(dirPath)) {
      return null
    }

    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    const candidates = entries
      .filter((entry) => entry.isFile() && entry.name.startsWith(WALLPAPER_PREFIX))
      .map((entry) => {
        const fullPath = path.join(dirPath, entry.name)
        const stat = fs.statSync(fullPath)
        return {
          name: entry.name,
          fullPath,
          mtimeMs: stat.mtimeMs
        }
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs)

    return candidates[0] || null
  }

  const clearWallpaperFiles = () => {
    const dirPath = getInternalDirFullPath()
    if (!fs.existsSync(dirPath)) {
      return 0
    }

    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
    let removedCount = 0

    entries.forEach((entry) => {
      if (!entry.isFile() || !entry.name.startsWith(WALLPAPER_PREFIX)) {
        return
      }

      const fullPath = path.join(dirPath, entry.name)
      fs.removeSync(fullPath)
      removedCount += 1
    })

    const remaining = fs.readdirSync(dirPath, { withFileTypes: true })
    if (!remaining.length) {
      fs.removeSync(dirPath)
    }

    return removedCount
  }

  const getWallpaperImageUrl = (token, version = Date.now()) => {
    const queryToken = token ? `token=${encodeURIComponent(token)}` : ''
    const queryVersion = `v=${encodeURIComponent(String(version))}`
    const query = [queryToken, queryVersion].filter(Boolean).join('&')
    return `/api/files/wallpaper/image?${query}`
  }

  const resolveWallpaperExt = (file) => {
    const extFromName = path.extname(String(file?.originalname || '')).toLowerCase()
    if (ALLOWED_WALLPAPER_EXTS.has(extFromName)) {
      return extFromName === '.jpeg' ? '.jpg' : extFromName
    }

    const extFromMime = MIME_TO_EXT[String(file?.mimetype || '').toLowerCase()]
    if (extFromMime && ALLOWED_WALLPAPER_EXTS.has(extFromMime)) {
      return extFromMime
    }

    return '.jpg'
  }

  const shouldSkipModifyNotification = (filePath) => {
    const withLeadingSlash = normalizeVirtualPath(filePath).toLowerCase()
    return withLeadingSlash === '/taskflow-data.json' || isInternalPath(withLeadingSlash)
  }

  // 配置 multer
  const storage = multer.memoryStorage()
  const upload = multer({ 
    storage,
    limits: { fileSize: 500 * 1024 * 1024 } // 500MB 限制
  })

  /**
   * 获取目录内容
   * GET /api/files/list?path=/
   */
  router.get('/list', async (req, res, next) => {
    try {
      const dirPath = req.query.path || '/'

      if (isInternalPath(dirPath)) {
        return res.json({ files: [] })
      }

      console.log(`[LIST] 📂 列出目录: ${dirPath}`)
      const result = await fileManager.listDirectory(dirPath)
      result.files = (result.files || []).filter((entry) => !isInternalPath(entry.path))
      console.log(`[LIST] ✅ 成功: 找到 ${result.files.length} 项`)
      res.json(result)
    } catch (error) {
      console.error(`[LIST] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 读取文件内容
   * GET /api/files/read?path=/file.txt
   */
  router.get('/read', async (req, res, next) => {
    try {
      const filePath = req.query.path
      if (!filePath) {
        return res.status(400).json({ error: '缺少 path 参数' })
      }
      if (isInternalPath(filePath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      console.log(`[READ] 📖 读取文件: ${filePath}`)
      const result = await fileManager.readFile(filePath)
      console.log(`[READ] ✅ 成功: 读取 ${result.content.length} 字符`)
      res.json(result)
    } catch (error) {
      console.error(`[READ] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 写入/保存文件
   * POST /api/files/write
   */
  router.post('/write', async (req, res, next) => {
    try {
      const { path: filePath, content } = req.body
      if (!filePath || content === undefined) {
        return res.status(400).json({ error: '缺少 path 或 content 参数' })
      }
      if (isInternalPath(filePath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      console.log(`[WRITE] 💾 保存文件: ${filePath} (${content.length} 字符)`)
      const result = await fileManager.writeFile(filePath, content)
      
      // 发送 WebSocket 通知
      const wsManager = req.app.locals.wsManager
      if (wsManager && !shouldSkipModifyNotification(filePath)) {
        const fileName = filePath.split('/').pop() || filePath
        const operatorDevice = req.user?.deviceName || '未知设备'
        wsManager.sendFileNotification('modify', fileName, operatorDevice)
      }
      
      console.log(`[WRITE] ✅ 成功`)
      res.json(result)
    } catch (error) {
      console.error(`[WRITE] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 上传文件
   * POST /api/files/upload
   */
  router.post('/upload', upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        console.error('[UPLOAD] ❌ 错误：没有接收到文件')
        return res.status(400).json({ error: '未找到上传的文件' })
      }

      const dirPath = req.body.path || '/'
      if (isInternalPath(dirPath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      const fileSizeMB = (req.file.size / 1024 / 1024).toFixed(2)
      console.log(`[UPLOAD] 📤 上传開始: ${req.file.originalname}`)
      console.log(`[UPLOAD]   大小: ${fileSizeMB}MB`)
      console.log(`[UPLOAD]   目录: ${dirPath}`)
      
      const result = await fileManager.uploadFile(
        dirPath,
        req.file.originalname,
        req.file.buffer
      )
      
      // 发送 WebSocket 通知
      const wsManager = req.app.locals.wsManager
      if (wsManager) {
        const operatorDevice = req.user?.deviceName || '未知设备'
        wsManager.sendFileNotification('upload', req.file.originalname, operatorDevice)
      }
      
      console.log(`[UPLOAD] ✅ 成功: ${req.file.originalname}`)
      res.json(result)
    } catch (error) {
      console.error(`[UPLOAD] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 获取当前壁纸信息
   * GET /api/files/wallpaper
   */
  router.get('/wallpaper', async (req, res, next) => {
    try {
      const current = getCurrentWallpaperFileName()
      if (!current) {
        return res.json({ exists: false, url: '' })
      }

      return res.json({
        exists: true,
        url: getWallpaperImageUrl(req.token, current.mtimeMs),
        modified: current.mtimeMs
      })
    } catch (error) {
      next(error)
    }
  })

  /**
   * 读取当前壁纸图片
   * GET /api/files/wallpaper/image
   */
  router.get('/wallpaper/image', async (req, res, next) => {
    try {
      const current = getCurrentWallpaperFileName()
      if (!current) {
        return res.status(404).json({ error: '未设置壁纸' })
      }

      const ext = path.extname(current.name).toLowerCase()
      const contentType = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.bmp': 'image/bmp',
        '.gif': 'image/gif'
      }[ext] || 'application/octet-stream'

      res.setHeader('Content-Type', contentType)
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Content-Disposition', `inline; filename="${current.name}"`)
      res.sendFile(current.fullPath)
    } catch (error) {
      next(error)
    }
  })

  /**
   * 上传或替换壁纸
   * POST /api/files/wallpaper
   */
  router.post('/wallpaper', upload.single('wallpaper'), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: '未找到上传的壁纸文件' })
      }

      if (!String(req.file.mimetype || '').startsWith('image/')) {
        return res.status(400).json({ error: '仅支持图片文件' })
      }

      const internalDir = getInternalDirFullPath()
      fs.ensureDirSync(internalDir)

      // 替换前清理旧壁纸，避免文件堆积
      clearWallpaperFiles()
      fs.ensureDirSync(internalDir)

      const ext = resolveWallpaperExt(req.file)
      const targetName = `${WALLPAPER_PREFIX}${ext}`
      const targetPath = path.join(internalDir, targetName)
      fs.writeFileSync(targetPath, req.file.buffer)

      const stat = fs.statSync(targetPath)

      return res.json({
        saved: true,
        exists: true,
        url: getWallpaperImageUrl(req.token, stat.mtimeMs),
        modified: stat.mtimeMs
      })
    } catch (error) {
      next(error)
    }
  })

  /**
   * 清除当前壁纸并恢复默认
   * DELETE /api/files/wallpaper
   */
  router.delete('/wallpaper', async (req, res, next) => {
    try {
      const removedCount = clearWallpaperFiles()
      return res.json({ cleared: true, removedCount })
    } catch (error) {
      next(error)
    }
  })

  /**
   * 创建文件夹
   * POST /api/files/mkdir
   */
  router.post('/mkdir', async (req, res, next) => {
    try {
      const { path: dirPath, name } = req.body
      if (!name) {
        return res.status(400).json({ error: '缺少 name 参数' })
      }
      if (isInternalPath(dirPath || '/')) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      console.log(`[MKDIR] 📁 创建文件夹: ${name}`)
      console.log(`[MKDIR]   位置: ${dirPath || '/'}`)
      
      const result = await fileManager.createDirectory(dirPath || '/', name)
      
      // 发送 WebSocket 通知
      const wsManager = req.app.locals.wsManager
      if (wsManager) {
        const operatorDevice = req.user?.deviceName || '未知设备'
        wsManager.sendFileNotification('create', name, operatorDevice)
      }
      
      console.log(`[MKDIR] ✅ 成功`)
      res.json(result)
    } catch (error) {
      console.error(`[MKDIR] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 删除文件或文件夹
   * DELETE /api/files/delete
   */
  router.delete('/delete', async (req, res, next) => {
    try {
      const { path: itemPath } = req.body
      if (!itemPath) {
        return res.status(400).json({ error: '缺少 path 参数' })
      }
      if (isInternalPath(itemPath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      const itemName = itemPath.split('/').pop() || itemPath
      console.log(`[DELETE] 🗑️ 删除项目: ${itemName}`)
      console.log(`[DELETE]   路径: ${itemPath}`)
      
      const result = await fileManager.deleteItem(itemPath)
      
      // 发送 WebSocket 通知
      const wsManager = req.app.locals.wsManager
      if (wsManager) {
        const operatorDevice = req.user?.deviceName || '未知设备'
        wsManager.sendFileNotification('delete', itemName, operatorDevice)
      }
      
      console.log(`[DELETE] ✅ 成功`)
      res.json(result)
    } catch (error) {
      console.error(`[DELETE] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

/**
 * 下载/预览文件
 * GET /api/files/download?path=/file.pdf&inline=true
 * 
 * Query 参数：
 *   - path: 文件路径（必需）
 *   - inline: "true" 时内联预览，否则下载
 */
router.get('/download', authenticate, async (req, res, next) => {
    try {
      const filePath = req.query.path
      const inline = req.query.inline === 'true'
      
      if (!filePath) {
        return res.status(400).json({ error: '缺少 path 参数' })
      }
      if (isInternalPath(filePath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      
      const fileName = path.basename(filePath)
      const fullPath = fileManager.getFullPath(filePath)
      
      console.log(`[DOWNLOAD] ${inline ? '📖 预览' : '⬇️ 下载'}文件: ${fileName}`)
      console.log(`[DOWNLOAD]   路径: ${filePath}`)

      if (inline) {
        // 内联显示模式（用于预览）
        const ext = fileName.split('.').pop().toLowerCase()
        const contentTypeMap = {
          'pdf': 'application/pdf',
          'jpg': 'image/jpeg',
          'jpeg': 'image/jpeg',
          'png': 'image/png',
          'gif': 'image/gif',
          'webp': 'image/webp',
          'svg': 'image/svg+xml',
          'bmp': 'image/bmp',
          'mp4': 'video/mp4',
          'webm': 'video/webm',
          'mov': 'video/quicktime',
          'avi': 'video/x-msvideo',
          'mkv': 'video/x-matroska',
          'mp3': 'audio/mpeg',
          'wav': 'audio/wav',
          'flac': 'audio/flac',
          'aac': 'audio/aac'
        }
        
        const contentType = contentTypeMap[ext] || 'application/octet-stream'
        res.setHeader('Content-Type', contentType)
        res.setHeader('Content-Disposition', `inline; filename="${fileName}"`)
        
        res.sendFile(fullPath, (err) => {
          if (err) {
            console.error(`[DOWNLOAD] ❌ 预览错误: ${err.message}`)
          } else {
            console.log(`[DOWNLOAD] ✅ 预览完成: ${fileName}`)
          }
        })
      } else {
        // 下载模式
        console.log(`[DOWNLOAD] ✅ 开始下载`)
        res.download(fullPath, fileName, (err) => {
          if (err) {
            console.error(`[DOWNLOAD] ❌ 下载错误: ${err.message}`)
          } else {
            console.log(`[DOWNLOAD] ✅ 下载完成: ${fileName}`)
          }
        })
      }
    } catch (error) {
      console.error(`[DOWNLOAD] ❌ 错误: ${error.message}`)
      next(error)
    }
  })

  /**
   * 获取文件/文件夹统计信息
   * GET /api/files/stats?path=/
   */
  router.get('/stats', async (req, res, next) => {
    try {
      const itemPath = req.query.path || '/'
      if (isInternalPath(itemPath)) {
        return res.status(403).json({ error: '访问被拒绝' })
      }
      const result = await fileManager.getStats(itemPath)
      res.json(result)
    } catch (error) {
      next(error)
    }
  })

  /**
   * 文件变化监听（SSE）
   * GET /api/files/watch
   */
  router.get('/watch', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')

    // 订阅文件变化
    const watcherId = fileManager.onFileChange((change) => {
      res.write(`data: ${JSON.stringify(change)}\n\n`)
    })

    // 客户端断开连接时清理
    req.on('close', () => {
      fileManager.offFileChange(watcherId)
      res.end()
    })

    // 心跳检测
    const interval = setInterval(() => {
      res.write(': heartbeat\n\n')
    }, 30000)

    req.on('close', () => {
      clearInterval(interval)
    })
  })

  return router
}
