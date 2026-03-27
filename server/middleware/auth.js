/**
 * 认证中间件 - 保护 API 路由
 * server/middleware/auth.js
 */

import authManager from '../lib/auth.js'

/**
 * 认证中间件 - 验证请求中的 token
 * 可以从以下位置读取 token：
 * 1. Authorization header: Bearer token
 * 2. URL query: ?token=xxx
 * 3. Cookie: webos_token
 */
export const authenticate = (req, res, next) => {
  try {
    let token = null

    // 从 Authorization header 读取
    const authHeader = req.headers.authorization
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7)
    }

    // 从 query 参数读取
    if (!token && req.query.token) {
      token = req.query.token
    }

    // 从 cookie 读取
    if (!token && req.cookies && req.cookies.webos_token) {
      token = req.cookies.webos_token
    }

    // 验证 token
    if (!token) {
      console.log(`[AUTH] ❌ 缺少认证 token`)
      return res.status(401).json({ error: '未授权：缺少 token' })
    }

    const decoded = authManager.verifyToken(token)
    if (!decoded) {
      console.log(`[AUTH] ❌ token 无效或已过期`)
      return res.status(401).json({ error: '未授权：token 无效或已过期' })
    }

    // 将 decoded 信息保存到 request，供后续使用
    req.user = decoded
    req.token = token

    next()
  } catch (error) {
    console.error(`[AUTH] ❌ 中间件错误:`, error.message)
    res.status(500).json({ error: '认证错误' })
  }
}

/**
 * 可选认证中间件 - 如果有 token 则验证，没有也允许（用于某些公开 API）
 */
export const optionalAuth = (req, res, next) => {
  try {
    let token = null

    const authHeader = req.headers.authorization
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7)
    }

    if (!token && req.query.token) {
      token = req.query.token
    }

    if (token) {
      const decoded = authManager.verifyToken(token)
      if (decoded) {
        req.user = decoded
        req.token = token
      }
    }

    next()
  } catch (error) {
    console.error(`[AUTH] ❌ 可选认证中间件错误:`, error.message)
    next() // 继续执行，不阻止
  }
}

export default { authenticate, optionalAuth }
