import express from 'express'
import { v4 as uuidv4 } from 'uuid'
import QRCode from 'qrcode'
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
router.get('/qrcode', async (req, res) => {
  try {
    const rawBaseUrl = String(req.query?.baseUrl || '').trim()

    if (!rawBaseUrl) {
      return res.status(400).json({ error: '缺少 baseUrl 参数' })
    }

    let parsedBaseUrl = null
    try {
      parsedBaseUrl = new URL(rawBaseUrl)
    } catch {
      return res.status(400).json({ error: 'baseUrl 格式无效' })
    }

    if (!['http:', 'https:'].includes(parsedBaseUrl.protocol)) {
      return res.status(400).json({ error: 'baseUrl 协议仅支持 http/https' })
    }

    const baseUrl = parsedBaseUrl.toString().replace(/\/$/, '')

    const deviceId = uuidv4()
    const deviceName = req.query.deviceName || 'Mobile Device'

    const token = authManager.generateToken(deviceId, deviceName)
    if (!token) {
      return res.status(500).json({ error: '无法生成二维码' })
    }

    const joiner = baseUrl.includes('?') ? '&' : '?'
    const loginUrl = `${baseUrl}${joiner}token=${encodeURIComponent(token)}`
    const qrCodeUrl = await QRCode.toDataURL(loginUrl, {
      width: 300,
      margin: 1,
      errorCorrectionLevel: 'M'
    })

    console.log(`[AUTH] 📱 二维码已生成: ${deviceName}`)
    res.json({
      success: true,
      qrCodeUrl,
      loginUrl,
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

    outer:
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIP = iface.address
          break outer
        }
      }
    }

    const protocol = req.protocol || 'http'
    const port = Number(process.env.PORT || 3000)
    const hostHeader = String(req.get('host') || '')
    const hostWithoutPort = hostHeader ? hostHeader.split(':')[0] : 'localhost'
    const localHost = hostWithoutPort === '127.0.0.1' ? '127.0.0.1' : 'localhost'

    res.json({
      success: true,
      local: `${protocol}://${localHost}:${port}`,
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
