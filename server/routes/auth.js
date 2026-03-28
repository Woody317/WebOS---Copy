import express from 'express'
import { v4 as uuidv4 } from 'uuid'
import authManager from '../lib/auth.js'
import { authenticate } from '../middleware/auth.js'
import os from 'os'

const router = express.Router()

// 中间件：确保所有响应都设置正确的 Content-Type
router.use((req, res, next) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  next()
})

/**
 * POST /api/auth/login
 * 用户登录 - 验证密码并生成 token
 */
router.post('/login', (req, res) => {
  try {
    const { password, deviceId = uuidv4(), deviceName = 'Unknown Device' } = req.body

    if (!password) {
      return res.status(400).json({ error: '缺少密码参数' })
    }

    // 验证密码
    if (!authManager.verifyPassword(password)) {
      console.log(`[AUTH] 🚫 登录失败: 密码错误`)
      return res.status(401).json({ error: '密码错误' })
    }

    // 生成 token
    const token = authManager.generateToken(deviceId, deviceName)
    if (!token) {
      return res.status(500).json({ error: '无法生成 token' })
    }

    console.log(`[AUTH] ✅ 登录成功: ${deviceName}`)
    res.json({
      success: true,
      token,
      message: '登录成功',
      expiresIn: '30 days'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 登录错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST /api/auth/verify
 * 验证 token 是否有效
 */
router.post('/verify', authenticate, (req, res) => {
  try {
    res.json({
      success: true,
      user: req.user,
      message: 'Token 有效'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 验证错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST /api/auth/change-password
 * 修改密码
 */
router.post('/change-password', authenticate, (req, res) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body

    // 验证参数
    if (!oldPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: '缺少必要参数' })
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: '新密码与确认密码不一致' })
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: '新密码必须至少 6 个字符' })
    }

    // 修改密码
    const success = authManager.changePassword(oldPassword, newPassword)
    if (!success) {
      return res.status(401).json({ error: '旧密码错误或修改失败' })
    }

    console.log(`[AUTH] ✅ 密码已修改: ${req.user.deviceName}`)
    res.json({
      success: true,
      message: '密码修改成功'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 修改密码错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * GET /api/auth/qrcode
 * 生成二维码（用于快速登录）
 * 参数：baseUrl（必需）、deviceName（可选）
 */
router.get('/qrcode', (req, res) => {
  try {
    const { baseUrl } = req.query
    
    if (!baseUrl) {
      return res.status(400).json({ error: '缺少 baseUrl 参数' })
    }

    const deviceId = uuidv4()
    const deviceName = req.query.deviceName || 'Mobile Device'
    
    // 生成 QR 码 URL
    const qrCodeUrl = authManager.generateQRCodeUrl(baseUrl, deviceId, deviceName)
    
    if (!qrCodeUrl) {
      return res.status(500).json({ error: '无法生成二维码' })
    }

    console.log(`[AUTH] 📱 二维码已生成: ${deviceName}`)
    res.json({
      success: true,
      qrCodeUrl,
      deviceId,
      message: '二维码生成成功'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 生成二维码错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST /api/auth/qrcode-login
 * 二维码登录 - 验证二维码中的 token
 */
router.post('/qrcode-login', (req, res) => {
  try {
    const { token } = req.body

    if (!token) {
      return res.status(400).json({ error: '缺少 token 参数' })
    }

    // 直接验证 token
    const decoded = authManager.verifyToken(token)
    if (!decoded) {
      return res.status(401).json({ error: 'Token 无效或已过期' })
    }

    console.log(`[AUTH] ✅ 二维码登录成功: ${decoded.deviceName}`)
    res.json({
      success: true,
      token,
      user: decoded,
      message: '二维码登录成功'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 二维码登录错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * POST /api/auth/logout
 * 登出（前端清除 token，后端可选处理）
 */
router.post('/logout', authenticate, (req, res) => {
  try {
    console.log(`[AUTH] ✅ 登出: ${req.user.deviceName}`)
    res.json({
      success: true,
      message: '登出成功'
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 登出错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

/**
 * GET /api/auth/access-urls
 * 获取访问地址和二维码信息
 */
router.get('/access-urls', (req, res) => {
  try {
    // 获取本机IP地址
    const interfaces = os.networkInterfaces()
    let localIP = 'localhost'
    
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIP = iface.address
          break
        }
      }
    }

    const protocol = req.protocol || 'http'
    const port = process.env.PORT || 3000
    const hostname = req.get('host') || `localhost:${port}`
    
    // 获取原始host（可能包含端口，如果是浏览器访问的话）
    const hostParts = hostname.split(':')
    const baseIP = hostParts[0]
    
    // 构造访问地址
    const localUrl = `${protocol}://${baseIP}:5173` // 开发环境Vite端口
    const lanUrl = `${protocol}://${localIP}:8080` // 可访问的局域网地址
    
    res.json({
      success: true,
      local: `${protocol}://${hostname}`,
      lan: `${protocol}://${localIP}:${port}`,
      ip: localIP,
      port: port,
      protocol: protocol
    })
  } catch (error) {
    console.error(`[AUTH] ❌ 获取访问地址错误:`, error.message)
    res.status(500).json({ error: error.message })
  }
})

export default router
