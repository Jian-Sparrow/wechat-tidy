// src/config/init-sqlite.js - SQLite 数据库初始化
const initSqlJs = require('sql.js')
const path = require('path')
const fs = require('fs')

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/wechat_tidy.db')

async function initDatabase() {
  const SQL = await initSqlJs()

  // 确保 data 目录存在
  const dataDir = path.dirname(DB_PATH)
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }

  // 加载现有数据库或创建新的
  let db
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH)
    db = new SQL.Database(buffer)
    console.log('Loaded existing database')
  } else {
    db = new SQL.Database()
    console.log('Created new database')
  }

  // 创建表
  console.log('Creating tables...')

  // 用户表
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      openid TEXT UNIQUE NOT NULL,
      nickname TEXT,
      avatar_url TEXT,
      summary_time TEXT DEFAULT '21:00:00',
      push_enabled INTEGER DEFAULT 1,
      push_type TEXT DEFAULT 'daily',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // 文章表
  db.run(`
    CREATE TABLE IF NOT EXISTS articles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      source TEXT,
      original_url TEXT,
      content TEXT,
      status TEXT DEFAULT 'pending',
      added_at TEXT DEFAULT (datetime('now')),
      summarized_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // 摘要表
  db.run(`
    CREATE TABLE IF NOT EXISTS summaries (
      id TEXT PRIMARY KEY,
      article_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      content_summary TEXT,
      key_points TEXT,
      highlights TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // 每日汇总表
  db.run(`
    CREATE TABLE IF NOT EXISTS daily_summaries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      summary_date TEXT NOT NULL,
      overview TEXT,
      topics TEXT,
      articles_summary TEXT,
      insights TEXT,
      article_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // 订阅消息记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      template_id TEXT NOT NULL,
      subscribed INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  // 插入测试数据
  console.log('Inserting test data...')

  // 测试用户
  try {
    db.run(`INSERT OR IGNORE INTO users (id, openid, nickname, summary_time, push_enabled) VALUES ('test_user_id', 'test_openid', '测试用户', '21:00:00', 1)`)
  } catch (e) {}

  // 测试文章
  const articles = [
    ['test_article_1', 'test_user_id', 'AI技术发展趋势：从GPT到多模态Agent', '科技前沿', 'https://mp.weixin.qq.com/s/test1', '近年来，人工智能技术发展迅猛，特别是大语言模型（LLM）的突破性进展。GPT系列模型的迭代升级，展示了AI在自然语言理解和生成方面的强大能力。多模态技术的融合让AI能够同时处理文本、图像、音频等多种信息形式。Agent（智能体）作为AI应用的新形态，正在各个领域展现出巨大潜力。', 'summarized'],
    ['test_article_2', 'test_user_id', '产品设计方法论：从用户需求到产品落地', '产品思维', 'https://mp.weixin.qq.com/s/test2', '产品设计是一门融合了用户研究、商业分析、交互设计等多学科的综合性工作。好的产品设计需要从用户需求出发，通过调研、分析、原型、测试等环节，最终将想法落地为具体的产品功能。', 'summarized'],
    ['test_article_3', 'test_user_id', '高效学习方法：费曼技巧与间隔重复', '自我提升', 'https://mp.weixin.qq.com/s/test3', '费曼技巧是一种高效的学习方法，核心理念是：如果你不能简单地将一个概念解释给别人听，说明你还没有真正理解它。间隔重复则是基于遗忘曲线原理，通过合理安排复习时间来提高记忆效率。', 'pending']
  ]

  articles.forEach(a => {
    try {
      db.run(`INSERT OR IGNORE INTO articles (id, user_id, title, source, original_url, content, status) VALUES (?, ?, ?, ?, ?, ?, ?)`, a)
    } catch (e) {}
  })

  // 测试摘要
  const summaries = [
    ['test_summary_1', 'test_article_1', 'test_user_id', '本文分析了AI技术的主要发展趋势，重点介绍了大语言模型、多模态技术和智能体三个方向的最新进展。', '["大语言模型能力持续突破","多模态融合成为重要方向","Agent智能体应用前景广阔"]', '["GPT-4参数规模达万亿级别","多模态准确率提升30%","Agent市场规模预计千亿"]'],
    ['test_summary_2', 'test_article_2', 'test_user_id', '本文系统介绍了产品设计的核心方法论，从用户需求分析到产品功能落地的完整流程。', '["从用户需求出发","竞品分析很重要","用户体验设计贯穿全程"]', '["用户调研要贯穿始终","原型设计快速迭代","数据驱动产品决策"]']
  ]

  summaries.forEach(s => {
    try {
      db.run(`INSERT OR IGNORE INTO summaries (id, article_id, user_id, content_summary, key_points, highlights) VALUES (?, ?, ?, ?, ?, ?)`, s)
    } catch (e) {}
  })

  // 今日汇总
  try {
    db.run(`INSERT OR IGNORE INTO daily_summaries (id, user_id, summary_date, overview, topics, articles_summary, insights, article_count) VALUES ('test_daily_1', 'test_user_id', date('now'), '今天收藏的文章涵盖了AI技术、产品设计和学习方法三个领域，内容丰富且实用。', '["人工智能","产品设计","学习方法"]', '[{"id":"test_article_1","title":"AI技术发展趋势","briefSummary":"大模型和多模态技术的最新进展"},{"id":"test_article_2","title":"产品设计方法论","briefSummary":"从需求到落地的完整流程"}]', '综合今天的文章，建议关注AI技术在产品设计中的应用，同时运用费曼技巧加深理解。', 3`)
  } catch (e) {}

  // 保存数据库
  const data = db.export()
  const buffer = Buffer.from(data)
  fs.writeFileSync(DB_PATH, buffer)

  db.close()

  console.log('Database initialization complete!')
  console.log(`Database file: ${DB_PATH}`)
}

initDatabase().catch(console.error)