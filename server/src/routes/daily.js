// src/routes/daily.js - 每日汇总路由
const express = require('express')
const router = express.Router()
const db = require('../config/database')
const authMiddleware = require('../middleware/auth')
const { generateDailySummary } = require('../services/llm')
const { generateId } = require('../utils/helper')

// 获取每日汇总
router.get('/summary', authMiddleware, (req, res) => {
  const { date } = req.query
  const targetDate = date || new Date().toISOString().split('T')[0]

  try {
    const summary = db.get(
      'SELECT * FROM daily_summaries WHERE user_id = ? AND summary_date = ?',
      [req.user.userId, targetDate]
    )

    if (!summary) {
      return res.json({
        success: true,
        data: null
      })
    }

    res.json({
      success: true,
      data: {
        date: summary.summary_date,
        overview: summary.overview,
        topics: JSON.parse(summary.topics || '[]'),
        articles: JSON.parse(summary.articles_summary || '[]'),
        insights: summary.insights,
        articleCount: summary.article_count
      }
    })
  } catch (err) {
    console.error('Get daily summary error:', err)
    res.status(500).json({
      success: false,
      message: '获取每日汇总失败'
    })
  }
})

// 获取每日汇总列表
router.get('/list', authMiddleware, (req, res) => {
  const { page = 1, pageSize = 20 } = req.query
  const offset = (page - 1) * pageSize

  try {
    const summaries = db.all(
      `SELECT * FROM daily_summaries
       WHERE user_id = ?
       ORDER BY summary_date DESC
       LIMIT ? OFFSET ?`,
      [req.user.userId, parseInt(pageSize), parseInt(offset)]
    )

    res.json({
      success: true,
      data: summaries.map(s => ({
        date: s.summary_date,
        articleCount: s.article_count,
        overview: s.overview
      }))
    })
  } catch (err) {
    console.error('Get daily summary list error:', err)
    res.status(500).json({
      success: false,
      message: '获取列表失败'
    })
  }
})

// 生成每日汇总
router.post('/generate', authMiddleware, async (req, res) => {
  const { date } = req.body
  const targetDate = date || new Date().toISOString().split('T')[0]

  try {
    // 获取当天已总结的文章
    const articles = db.all(
      `SELECT a.id, a.title, a.source, s.content_summary, s.key_points
       FROM articles a
       LEFT JOIN summaries s ON a.id = s.article_id
       WHERE a.user_id = ? AND date(a.added_at) = ? AND a.status = 'summarized'`,
      [req.user.userId, targetDate]
    )

    if (articles.length === 0) {
      return res.status(400).json({
        success: false,
        message: '今天还没有已总结的文章'
      })
    }

    // 调用 LLM 生成每日汇总
    const dailySummary = await generateDailySummary(articles)

    // 检查是否已存在
    const existing = db.get(
      'SELECT id FROM daily_summaries WHERE user_id = ? AND summary_date = ?',
      [req.user.userId, targetDate]
    )

    if (existing) {
      db.run(
        `UPDATE daily_summaries SET overview = ?, topics = ?, articles_summary = ?, insights = ?, article_count = ? WHERE user_id = ? AND summary_date = ?`,
        [
          dailySummary.overview,
          JSON.stringify(dailySummary.topics),
          JSON.stringify(dailySummary.articles),
          dailySummary.insights,
          articles.length,
          req.user.userId,
          targetDate
        ]
      )
    } else {
      const summaryId = generateId()
      db.run(
        `INSERT INTO daily_summaries (id, user_id, summary_date, overview, topics, articles_summary, insights, article_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          summaryId,
          req.user.userId,
          targetDate,
          dailySummary.overview,
          JSON.stringify(dailySummary.topics),
          JSON.stringify(dailySummary.articles),
          dailySummary.insights,
          articles.length
        ]
      )
    }

    res.json({
      success: true,
      data: dailySummary
    })
  } catch (err) {
    console.error('Generate daily summary error:', err)
    res.status(500).json({
      success: false,
      message: '生成每日汇总失败'
    })
  }
})

module.exports = router