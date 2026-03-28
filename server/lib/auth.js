/**
 * 认证管理库 - 密码和 JWT token 管理
 * server/lib/auth.js
 */

import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import fs from 'fs-extra'
import path from 'path'
import os from 'os'

// 配置文件路径
const CONFIG_DIR = path.join(os.homedir(), '.webos')
const CONFIG_FILE = path.join(CONFIG_DIR, 'auth.json')
const SECRET_KEY = 'webos-secret-key-2024-secure' // 实际应该从环境变量读取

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
        // 创建默认配置，默认密码为 Simmy8311
        const config = {
          passwordHash: bcrypt.hashSync('Simmy8311', 10),
          createdAt: new Date().toISOString(),
          lastModified: new Date().toISOString()
        }
        fs.writeJsonSync(CONFIG_FILE, config, { spaces: 2 })
        console.log(`[AUTH] ✅ 创建默认认证配置: ${CONFIG_FILE}`)
      }
    } catch (error) {
      console.error(`[AUTH] ❌ 初始化配置失败:`, error.message)
    }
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
      const token = jwt.sign(
        {
          deviceId,
          deviceName,
          timestamp: Date.now()
        },
        SECRET_KEY,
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
      const decoded = jwt.verify(token, SECRET_KEY)
      console.log(`[AUTH] ✅ token 验证成功: ${decoded.deviceId}`)
      return decoded
    } catch (error) {
      console.error(`[AUTH] ❌ token 验证失败:`, error.message)
      return null
    }
  }

  /**
   * 生成带 token 的二维码 URL
   * @param {string} baseUrl - 基础 URL (http://192.168.1.100:5173)
   * @param {string} deviceId - 设备标识
   * @param {string} deviceName - 设备名称
   * @returns {string}
   */
  generateQRCodeUrl(baseUrl, deviceId, deviceName = 'Device') {
    try {
      const token = this.generateToken(deviceId, deviceName)
      if (!token) return null

      // 生成带 token 的 URL
      const fullUrl = `${baseUrl}?token=${encodeURIComponent(token)}`
      
      // 生成二维码数据 URL
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(fullUrl)}`
      
      console.log(`[AUTH] 📱 生成二维码链接`)
      return qrCodeUrl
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
