// src/routes/user.js - 用户路由
const express = require('express')
const router = express.Router()
const db = require('../config/database')
const authMiddleware = require('../middleware/auth')

// 获取用户信息
router.get('/info', authMiddleware, (req, res) => {
  try {
    const user = db.get(
      'SELECT id, nickname, avatar_url, summary_time, push_enabled, push_type FROM users WHERE id = ?',
      [req.user.userId]
    )

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在'
      })
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatar_url,
        settings: {
          summaryTime: user.summary_time || '21:00',
          pushEnabled: user.push_enabled === 1,
          pushType: user.push_type || 'daily'
        }
      }
    })
  } catch (err) {
    console.error('Get user info error:', err)
    res.status(500).json({
      success: false,
      message: '获取用户信息失败'
    })
  }
})

// 更新用户设置
router.put('/settings', authMiddleware, (req, res) => {
  const { summaryTime, pushEnabled, pushType } = req.body

  try {
    const user = db.get('SELECT * FROM users WHERE id = ?', [req.user.userId])

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在'
      })
    }

    const updates = []
    const values = []

    if (summaryTime !== undefined) {
      updates.push('summary_time = ?')
      values.push(summaryTime)
    }

    if (pushEnabled !== undefined) {
      updates.push('push_enabled = ?')
      values.push(pushEnabled ? 1 : 0)
    }

    if (pushType !== undefined) {
      updates.push('push_type = ?')
      values.push(pushType)
    }

    if (updates.length > 0) {
      values.push(req.user.userId)
      db.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, values)
    }

    res.json({
      success: true,
      message: '设置更新成功'
    })
  } catch (err) {
    console.error('Update settings error:', err)
    res.status(500).json({
      success: false,
      message: '更新设置失败'
    })
  }
})

module.exports = router