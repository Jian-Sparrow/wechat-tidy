// src/middleware/auth.js - 认证中间件
const jwt = require('jsonwebtoken')

// 默认密钥（仅开发环境使用）
const DEFAULT_SECRET = 'dev_secret_key'

// 判断是否为开发模式
const isDev = process.env.NODE_ENV !== 'production'

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  const secret = process.env.JWT_SECRET || DEFAULT_SECRET

  // 开发模式：如果没有 token，自动注入测试用户
  if (isDev && (!authHeader || !authHeader.startsWith('Bearer '))) {
    req.user = { userId: 'test_user_id', openid: 'test_openid' }
    return next()
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: '未提供认证令牌'
    })
  }

  const token = authHeader.split(' ')[1]

  try {
    const decoded = jwt.verify(token, secret)
    req.user = decoded
    next()
  } catch (err) {
    // 开发模式下，即使 token 无效也允许访问
    if (isDev) {
      req.user = { userId: 'test_user_id', openid: 'test_openid' }
      return next()
    }

    return res.status(401).json({
      success: false,
      message: '令牌无效或已过期'
    })
  }
}

module.exports = authMiddleware