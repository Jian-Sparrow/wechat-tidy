// src/routes/summary.js - 摘要路由
const express = require('express')
const router = express.Router()
const db = require('../config/database')
const authMiddleware = require('../middleware/auth')
const { generateSummary } = require('../services/llm')
const { generateId } = require('../utils/helper')

// 获取文章摘要
router.get('/:articleId', authMiddleware, (req, res) => {
  const { articleId } = req.params

  try {
    // 获取文章信息
    const article = db.get(
      'SELECT * FROM articles WHERE id = ? AND user_id = ?',
      [articleId, req.user.userId]
    )

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章不存在'
      })
    }

    // 获取摘要
    const summary = db.get(
      'SELECT * FROM summaries WHERE article_id = ?',
      [articleId]
    )

    res.json({
      success: true,
      data: {
        article: {
          id: article.id,
          title: article.title,
          source: article.source,
          originalUrl: article.original_url,
          addedAt: article.added_at
        },
        summary: summary ? {
          contentSummary: summary.content_summary,
          keyPoints: JSON.parse(summary.key_points || '[]'),
          highlights: JSON.parse(summary.highlights || '[]')
        } : null
      }
    })
  } catch (err) {
    console.error('Get summary error:', err)
    res.status(500).json({
      success: false,
      message: '获取摘要失败'
    })
  }
})

// 生成摘要
router.post('/generate/:articleId', authMiddleware, async (req, res) => {
  const { articleId } = req.params

  try {
    // 获取文章
    const article = db.get(
      'SELECT * FROM articles WHERE id = ? AND user_id = ?',
      [articleId, req.user.userId]
    )

    if (!article) {
      return res.status(404).json({
        success: false,
        message: '文章不存在'
      })
    }

    if (!article.content) {
      return res.status(400).json({
        success: false,
        message: '文章内容为空，无法生成摘要'
      })
    }

    // 调用 LLM 生成摘要
    const summary = await generateSummary(article.title, article.content)

    // 检查是否已存在
    const existing = db.get('SELECT id FROM summaries WHERE article_id = ?', [articleId])

    if (existing) {
      db.run(
        `UPDATE summaries SET content_summary = ?, key_points = ?, highlights = ? WHERE article_id = ?`,
        [summary.contentSummary, JSON.stringify(summary.keyPoints), JSON.stringify(summary.highlights), articleId]
      )
    } else {
      const summaryId = generateId()
      db.run(
        `INSERT INTO summaries (id, article_id, user_id, content_summary, key_points, highlights)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [summaryId, articleId, req.user.userId, summary.contentSummary, JSON.stringify(summary.keyPoints), JSON.stringify(summary.highlights)]
      )
    }

    // 更新文章状态
    db.run(
      "UPDATE articles SET status = 'summarized', summarized_at = datetime('now') WHERE id = ?",
      [articleId]
    )

    res.json({
      success: true,
      data: summary
    })
  } catch (err) {
    console.error('Generate summary error:', err)
    res.status(500).json({
      success: false,
      message: '生成摘要失败'
    })
  }
})

module.exports = router