/**
 * 认证管理库 - 密码和 JWT token 管理
 * server/lib/auth.js
 */

import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import fs from 'fs-extra'
import path from 'path'
import os from 'os'
import crypto from 'crypto'

// 配置文件路径
const CONFIG_DIR = path.join(os.homedir(), '.webos')
const CONFIG_FILE = path.join(CONFIG_DIR, 'auth.json')
const LEGACY_SECRET_KEY = 'webos-secret-key-2024-secure'
const DEFAULT_PASSWORD = process.env.WEBOS_DEFAULT_PASSWORD || 'Simmy8311'

const readEnvSecret = () => String(process.env.WEBOS_JWT_SECRET || '').trim()

const createRandomSecret = () => crypto.randomBytes(48).toString('hex')

class AuthManager {
  constructor() {
    this.initConfig()
  }

  /**
   * 初始化配置文件
   */
  initConfig() {
    try {
      if (!fs.existsSync(CONFIG_DIR)) {
        fs.mkdirSync(CONFIG_DIR, { recursive: true })
      }

      if (!fs.existsSync(CONFIG_FILE)) {
        // 首次初始化：写入默认密码哈希和随机 JWT secret。
        const envSecret = readEnvSecret()
        const config = {
          passwordHash: bcrypt.hashSync(DEFAULT_PASSWORD, 10),
          jwtSecret: envSecret || createRandomSecret(),
          createdAt: new Date().toISOString(),
          lastModified: new Date().toISOString()
        }
        fs.writeJsonSync(CONFIG_FILE, config, { spaces: 2 })
        console.log(`[AUTH] ✅ 创建默认认证配置: ${CONFIG_FILE}`)
        return
      }

      // 平滑迁移：旧配置文件没有 jwtSecret 时自动补齐。
      const existing = fs.readJsonSync(CONFIG_FILE)
      if (!existing?.jwtSecret) {
        existing.jwtSecret = readEnvSecret() || createRandomSecret()
        existing.lastModified = new Date().toISOString()
        fs.writeJsonSync(CONFIG_FILE, existing, { spaces: 2 })
        console.log('[AUTH] ✅ 已补充 JWT secret 到本地配置')
      }
    } catch (error) {
      console.error(`[AUTH] ❌ 初始化配置失败:`, error.message)
    }
  }

  getSigningSecret() {
    const envSecret = readEnvSecret()
    if (envSecret) return envSecret

    const config = this.getConfig()
    const configSecret = String(config?.jwtSecret || '').trim()
    if (configSecret) return configSecret

    return LEGACY_SECRET_KEY
  }

  /**
   * 获取配置
   */
  getConfig() {
    try {
      return fs.readJsonSync(CONFIG_FILE)
    } catch (error) {
      console.error(`[AUTH] ❌ 读取配置失败:`, error.message)
      return null
    }
  }

  /**
   * 验证密码
   * @param {string} password - 明文密码
   * @returns {boolean}
   */
  verifyPassword(password) {
    try {
      const config = this.getConfig()
      if (!config) return false
      
      const isValid = bcrypt.compareSync(password, config.passwordHash)
      console.log(`[AUTH] 🔐 密码验证: ${isValid ? '✅ 成功' : '❌ 失败'}`)
      return isValid
    } catch (error) {
      console.error(`[AUTH] ❌ 验证密码失败:`, error.message)
      return false
    }
  }

  /**
   * 修改密码
   * @param {string} oldPassword - 旧密码
   * @param {string} newPassword - 新密码
   * @returns {boolean}
   */
  changePassword(oldPassword, newPassword) {
    try {
      // 验证旧密码
      if (!this.verifyPassword(oldPassword)) {
        console.error(`[AUTH] ❌ 旧密码不正确`)
        return false
      }

      // 验证新密码
      if (!newPassword || newPassword.length < 6) {
        console.error(`[AUTH] ❌ 新密码必须至少 6 个字符`)
        return false
      }

      // 更新密码
      const config = this.getConfig()
      config.passwordHash = bcrypt.hashSync(newPassword, 10)
      config.lastModified = new Date().toISOString()
      
      fs.writeJsonSync(CONFIG_FILE, config, { spaces: 2 })
      console.log(`[AUTH] ✅ 密码已修改`)
      return true
    } catch (error) {
      console.error(`[AUTH] ❌ 修改密码失败:`, error.message)
      return false
    }
  }

  /**
   * 生成 JWT token
   * @param {string} deviceId - 设备标识
   * @param {string} deviceName - 设备名称
   * @returns {string}
   */
  generateToken(deviceId, deviceName = 'Unknown Device') {
    try {
      const signingSecret = this.getSigningSecret()
      const token = jwt.sign(
        {
          deviceId,
          deviceName,
          timestamp: Date.now()
        },
        signingSecret,
        { expiresIn: '30d' } // token 30 天过期
      )
      console.log(`[AUTH] 🎟️ 生成 token: ${deviceId}`)
      return token
    } catch (error) {
      console.error(`[AUTH] ❌ 生成 token 失败:`, error.message)
      return null
    }
  }

  /**
   * 验证 JWT token
   * @param {string} token
   * @returns {object|null}
   */
  verifyToken(token) {
    try {
      const signingSecret = this.getSigningSecret()
      const decoded = jwt.verify(token, signingSecret)
      return decoded
    } catch (error) {
      // 兼容历史 token：仅当当前 secret 非旧值时，回退尝试旧固定密钥。
      try {
        const signingSecret = this.getSigningSecret()
        if (signingSecret !== LEGACY_SECRET_KEY) {
          return jwt.verify(token, LEGACY_SECRET_KEY)
        }
      } catch {}

      console.error(`[AUTH] ❌ token 验证失败:`, error.message)
      return null
    }
  }

  /**
   * 生成带 token 的登录 URL
   * @param {string} baseUrl - 基础 URL (http://192.168.1.100:5173)
   * @param {string} deviceId - 设备标识
   * @param {string} deviceName - 设备名称
   * @returns {string}
   */
  generateQRCodeUrl(baseUrl, deviceId, deviceName = 'Device') {
    try {
      const token = this.generateToken(deviceId, deviceName)
      if (!token) return null

      const joiner = String(baseUrl || '').includes('?') ? '&' : '?'
      const fullUrl = `${baseUrl}${joiner}token=${encodeURIComponent(token)}`

      console.log(`[AUTH] 📱 生成登录链接`)
      return fullUrl
    } catch (error) {
      console.error(`[AUTH] ❌ 生成二维码失败:`, error.message)
      return null
    }
  }

  /**
   * 验证并返回设备 ID
   * @param {string} token - JWT token
   * @returns {string|null}
   */
  getDeviceFromToken(token) {
    const decoded = this.verifyToken(token)
    return decoded ? decoded.deviceId : null
  }
}

export default new AuthManager()
