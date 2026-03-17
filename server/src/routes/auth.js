// src/routes/auth.js - 认证路由
const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const db = require('../config/database')
const { generateId } = require('../utils/helper')

// 微信登录
router.post('/login', async (req, res) => {
  const { code } = req.body

  if (!code) {
    return res.status(400).json({
      success: false,
      message: '缺少登录凭证'
    })
  }

  try {
    // 开发模式：直接用 code 作为 openid
    const openid = `openid_${code}`

    // 查询用户是否存在
    let user = db.get('SELECT * FROM users WHERE openid = ?', [openid])

    if (!user) {
      // 创建新用户
      const userId = generateId()
      db.run('INSERT INTO users (id, openid) VALUES (?, ?)', [userId, openid])
      user = db.get('SELECT * FROM users WHERE id = ?', [userId])
    }

    // 生成 JWT
    const token = jwt.sign(
      { userId: user.id, openid: user.openid },
      process.env.JWT_SECRET || 'dev_secret_key',
      { expiresIn: '7d' }
    )

    res.json({
      success: true,
      data: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatar_url
      },
      token
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({
      success: false,
      message: '登录失败'
    })
  }
})

// 测试登录（开发环境）
router.post('/test-login', (req, res) => {
  try {
    // 创建或获取测试用户
    let user = db.get("SELECT * FROM users WHERE id = 'test_user_id'")

    if (!user) {
      db.run(
        "INSERT INTO users (id, openid, nickname, summary_time, push_enabled) VALUES ('test_user_id', 'test_openid', '测试用户', '21:00:00', 1)"
      )
      user = db.get("SELECT * FROM users WHERE id = 'test_user_id'")
    }

    const token = jwt.sign(
      { userId: 'test_user_id', openid: 'test_openid' },
      process.env.JWT_SECRET || 'dev_secret_key',
      { expiresIn: '7d' }
    )

    res.json({
      success: true,
      data: {
        id: 'test_user_id',
        nickname: '测试用户',
        avatarUrl: ''
      },
      token
    })
  } catch (err) {
    console.error('Test login error:', err)
    res.status(500).json({
      success: false,
      message: '测试登录失败'
    })
  }
})

module.exports = router