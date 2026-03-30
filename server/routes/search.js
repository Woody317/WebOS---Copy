/**
 * 文件搜索路由
 */

import express from 'express'
import fs from 'fs-extra'
import path from 'path'

/**
 * 创建搜索路由
 * @param {string} sharedPath - 共享文件夹路径
 * @returns {Router} Express 路由器
 */
export default function searchRoutes(sharedPath) {
  const router = express.Router()

  /**
   * 搜索文件
   * GET /api/search?q=keyword&limit=20
   */
  router.get('/', async (req, res) => {
    try {
      const query = String(req.query.q || '').trim()
      const limit = Math.min(parseInt(req.query.limit) || 50, 200)

      if (!query || query.trim().length === 0) {
        return res.json({
          results: [],
          message: '请输入搜索关键词'
        })
      }

      console.log(`🔍 开始搜索: "${query}", 限制: ${limit}`)

      // 执行搜索
      const results = []
      await searchFiles(sharedPath, sharedPath, query, results, limit)

      // 按相关性排序结果
      results.sort((a, b) => {
        // 优先显示完全匹配的
        const aExact = a.name.toLowerCase() === query.toLowerCase()
        const bExact = b.name.toLowerCase() === query.toLowerCase()
        if (aExact !== bExact) return aExact ? -1 : 1

        // 其次显示文件名开头匹配的
        const aStart = a.name.toLowerCase().startsWith(query.toLowerCase())
        const bStart = b.name.toLowerCase().startsWith(query.toLowerCase())
        if (aStart !== bStart) return aStart ? -1 : 1

        // 最后按路径深度排序
        return a.path.split('/').length - b.path.split('/').length
      })

      // 限制结果数量
      const limitedResults = results.slice(0, limit)

      console.log(`✅ 搜索完成: 找到 ${limitedResults.length} 个结果`)

      res.json({
        results: limitedResults,
        total: results.length,
        limited: results.length > limit,
        query: query
      })
    } catch (error) {
      console.error('❌ 搜索失败:', error)
      res.status(500).json({
        error: error.message || 'Internal Server Error'
      })
    }
  })

  return router
}

/**
 * 递归搜索文件
 * @param {string} startPath - 起始路径（共享文件夹）
 * @param {string} currentPath - 当前搜索路径
 * @param {string} query - 搜索关键词
 * @param {Array} results - 搜索结果数组
 * @param {number} limit - 结果限制
 */
async function searchFiles(startPath, currentPath, query, results, limit) {
  // 达到限制时停止搜索
  if (results.length >= limit) {
    return
  }

  try {
    const entries = await fs.readdir(currentPath, { withFileTypes: true })
    const normalizedQuery = String(query || '').toLowerCase()

    for (const entry of entries) {
      if (results.length >= limit) {
        break
      }

      // 跳过隐藏文件和 node_modules
      if (entry.name.startsWith('.') || entry.name === 'node_modules') {
        continue
      }

      const fullPath = path.join(currentPath, entry.name)
      const relativePath = path.relative(startPath, fullPath)
      const displayPath = '/' + relativePath.split(path.sep).join('/')

      // 匹配搜索条件
      const nameMatches = entry.name.toLowerCase().includes(normalizedQuery)
      const pathMatches = displayPath.toLowerCase().includes(normalizedQuery)

      if (nameMatches || pathMatches) {
        // 获取文件信息
        const stats = await fs.stat(fullPath)
        
        results.push({
          name: entry.name,
          path: displayPath,
          isDirectory: entry.isDirectory(),
          size: stats.size,
          modified: stats.mtime,
          type: getFileType(entry.name)
        })
      }

      // 递归搜索子目录
      if (entry.isDirectory()) {
        await searchFiles(startPath, fullPath, query, results, limit)
      }
    }
  } catch (error) {
    // 忽略无法访问的目录
    if (error.code !== 'EACCES') {
      console.error(`搜索 ${currentPath} 时出错:`, error.message)
    }
  }
}

/**
 * 获取文件类型
 */
function getFileType(fileName) {
  const ext = fileName.split('.').pop().toLowerCase()
  const types = {
    'txt': '📄', 'md': '📝', 'json': '⚙️', 'js': '🟨', 'ts': '🟦',
    'jsx': '⚛️', 'tsx': '⚛️', 'html': '🌐', 'css': '🎨', 'scss': '🎨',
    'pdf': '📕', 'doc': '📘', 'docx': '📘', 'xls': '📗', 'xlsx': '📗',
    'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️', 'gif': '🖼️', 'webp': '🖼️',
    'mp3': '🎵', 'wav': '🎵', 'flac': '🎵',
    'mp4': '🎬', 'avi': '🎬', 'mov': '🎬',
    'zip': '📦', 'tar': '📦', 'rar': '📦', '7z': '📦'
  }
  return types[ext] || '📄'
}
