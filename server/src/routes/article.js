// src/routes/article.js - 文章路由
const express = require('express')
const router = express.Router()
const db = require('../config/database')
const authMiddleware = require('../middleware/auth')
const { parseArticle } = require('../services/parser')
const { generateId } = require('../utils/helper')

// 解析文章链接
router.post('/parse', async (req, res) => {
  const { url } = req.body

  if (!url) {
    return res.status(400).json({
      success: false,
      message: '缺少文章链接'
    })
  }

  try {
    const articleInfo = await parseArticle(url)

    res.json({
      success: true,
      data: articleInfo
    })
  } catch (err) {
    console.error('Parse article error:', err)
    res.status(500).json({
      success: false,
      message: err.message || '解析文章失败'
    })
  }
})

// 添加文章
router.post('/add', authMiddleware, async (req, res) => {
  const { url, title, source, cover } = req.body

  if (!url || !title) {
    return res.status(400).json({
      success: false,
      message: '缺少必要参数'
    })
  }

  try {
    // 检查是否已添加过
    const existing = db.get(
      'SELECT id FROM articles WHERE user_id = ? AND original_url = ?',
      [req.user.userId, url]
    )

    if (existing) {
      return res.status(400).json({
        success: false,
        message: '文章已添加过'
      })
    }

    // 获取文章内容
    let content = ''
    try {
      const articleInfo = await parseArticle(url)
      content = articleInfo.content || ''
    } catch (e) {
      console.log('Failed to parse article content:', e.message)
    }

    const articleId = generateId()
    db.run(
      `INSERT INTO articles (id, user_id, title, source, original_url, content, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
      [articleId, req.user.userId, title, source || '', url, content]
    )

    res.json({
      success: true,
      data: { id: articleId }
    })
  } catch (err) {
    console.error('Add article error:', err)
    res.status(500).json({
      success: false,
      message: '添加文章失败'
    })
  }
})

// 获取文章列表
router.get('/list', authMiddleware, (req, res) => {
  const { page = 1, pageSize = 20, status, date } = req.query
  const offset = (page - 1) * pageSize

  try {
    let whereClause = 'WHERE user_id = ?'
    const values = [req.user.userId]

    if (status) {
      whereClause += ' AND status = ?'
      values.push(status)
    }

    if (date) {
      whereClause += " AND date(added_at) = ?"
      values.push(date)
    }

    // 获取总数
    const countResult = db.get(
      `SELECT COUNT(*) as total FROM articles ${whereClause}`,
      values
    )

    // 获取列表
    values.push(parseInt(pageSize), parseInt(offset))
    const articles = db.all(
      `SELECT id, title, source, original_url, status, added_at, summarized_at
       FROM articles ${whereClause}
       ORDER BY added_at DESC
       LIMIT ? OFFSET ?`,
      values
    )

    // 获取今日数量
    const todayResult = db.get(
      "SELECT COUNT(*) as count FROM articles WHERE user_id = ? AND date(added_at) = date('now')",
      [req.user.userId]
    )

    res.json({
      success: true,
      data: {
        list: articles.map(item => ({
          id: item.id,
          title: item.title,
          source: item.source,
          originalUrl: item.original_url,
          status: item.status,
          addedAt: item.added_at,
          summarizedAt: item.summarized_at
        })),
        total: countResult.total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        todayCount: todayResult ? todayResult.count : 0
      }
    })
  } catch (err) {
    console.error('Get article list error:', err)
    res.status(500).json({
      success: false,
      message: '获取文章列表失败'
    })
  }
})

// 获取文章详情
router.get('/:id', authMiddleware, (req, res) => {
  const { id } = req.params

  try {
    const article = db.get(
      'SELECT * FROM articles WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章不存在'
      })
    }

    res.json({
      success: true,
      data: {
        id: article.id,
        title: article.title,
        source: article.source,
        originalUrl: article.original_url,
        content: article.content,
        status: article.status,
        addedAt: article.added_at,
        summarizedAt: article.summarized_at
      }
    })
  } catch (err) {
    console.error('Get article detail error:', err)
    res.status(500).json({
      success: false,
      message: '获取文章详情失败'
    })
  }
})

// 删除文章
router.delete('/:id', authMiddleware, (req, res) => {
  const { id } = req.params

  try {
    const result = db.run(
      'DELETE FROM articles WHERE id = ? AND user_id = ?',
      [id, req.user.userId]
    )

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: '文章不存在'
      })
    }

    res.json({
      success: true,
      message: '删除成功'
    })
  } catch (err) {
    console.error('Delete article error:', err)
    res.status(500).json({
      success: false,
      message: '删除文章失败'
    })
  }
})

module.exports = router