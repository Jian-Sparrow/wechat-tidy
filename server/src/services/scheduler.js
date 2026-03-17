// src/services/scheduler.js - 定时任务服务
const cron = require('node-cron')
const db = require('../config/database')
const { generateSummary, generateDailySummary: llmGenerateDailySummary } = require('./llm')
const { generateId } = require('../utils/helper')

/**
 * 定时生成每日汇总
 * 每分钟检查是否有用户需要生成汇总
 */
function scheduleDailySummary() {
  // 每分钟执行一次检查
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date()
      const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

      // 查找当前时间需要总结的用户
      const users = db.all(
        'SELECT id, openid, push_enabled, push_type FROM users WHERE summary_time = ? AND push_enabled = 1',
        [currentTime]
      )

      if (users.length === 0) return

      console.log(`[Scheduler] Found ${users.length} users to summarize at ${currentTime}`)

      for (const user of users) {
        await processUserSummary(user)
      }
    } catch (err) {
      console.error('[Scheduler] Error:', err)
    }
  })

  console.log('[Scheduler] Daily summary scheduler started')
}

/**
 * 处理单个用户的摘要生成
 */
async function processUserSummary(user) {
  try {
    const today = new Date().toISOString().split('T')[0]

    // 获取用户今天待总结的文章
    const articles = db.all(
      `SELECT id, title, content FROM articles
       WHERE user_id = ? AND date(added_at) = ? AND status = 'pending'`,
      [user.id, today]
    )

    if (articles.length === 0) {
      console.log(`[Scheduler] No pending articles for user ${user.id}`)
      return
    }

    console.log(`[Scheduler] Processing ${articles.length} articles for user ${user.id}`)

    // 生成每篇文章的摘要
    for (const article of articles) {
      try {
        if (article.content) {
          const summary = await generateSummary(article.title, article.content)

          // 保存摘要
          const summaryId = generateId()

          // 检查是否已存在
          const existing = db.get('SELECT id FROM summaries WHERE article_id = ?', [article.id])

          if (existing) {
            db.run(
              `UPDATE summaries SET content_summary = ?, key_points = ?, highlights = ? WHERE article_id = ?`,
              [summary.contentSummary, JSON.stringify(summary.keyPoints), JSON.stringify(summary.highlights), article.id]
            )
          } else {
            db.run(
              `INSERT INTO summaries (id, article_id, user_id, content_summary, key_points, highlights)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [summaryId, article.id, user.id, summary.contentSummary, JSON.stringify(summary.keyPoints), JSON.stringify(summary.highlights)]
            )
          }

          // 更新文章状态
          db.run(
            "UPDATE articles SET status = 'summarized', summarized_at = datetime('now') WHERE id = ?",
            [article.id]
          )
        }
      } catch (err) {
        console.error(`[Scheduler] Failed to summarize article ${article.id}:`, err)
      }
    }

    // 生成每日汇总
    await generateDailySummaryForUser(user.id, today)

  } catch (err) {
    console.error(`[Scheduler] Failed to process user ${user.id}:`, err)
  }
}

/**
 * 为用户生成每日汇总
 */
async function generateDailySummaryForUser(userId, date) {
  const articles = db.all(
    `SELECT a.id, a.title, a.source, s.content_summary, s.key_points
     FROM articles a
     LEFT JOIN summaries s ON a.id = s.article_id
     WHERE a.user_id = ? AND date(a.added_at) = ? AND a.status = 'summarized'`,
    [userId, date]
  )

  if (articles.length === 0) return

  try {
    const dailySummary = await llmGenerateDailySummary(articles)

    const summaryId = generateId()

    // 检查是否已存在
    const existing = db.get(
      'SELECT id FROM daily_summaries WHERE user_id = ? AND summary_date = ?',
      [userId, date]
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
          userId,
          date
        ]
      )
    } else {
      db.run(
        `INSERT INTO daily_summaries (id, user_id, summary_date, overview, topics, articles_summary, insights, article_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          summaryId,
          userId,
          date,
          dailySummary.overview,
          JSON.stringify(dailySummary.topics),
          JSON.stringify(dailySummary.articles),
          dailySummary.insights,
          articles.length
        ]
      )
    }

    console.log(`[Scheduler] Generated daily summary for user ${userId}`)
  } catch (err) {
    console.error(`[Scheduler] Failed to generate daily summary:`, err)
  }
}

module.exports = {
  scheduleDailySummary
}