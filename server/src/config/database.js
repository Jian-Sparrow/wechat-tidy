// src/config/database.js - SQLite 数据库配置 (使用 sql.js)
const initSqlJs = require('sql.js')
const path = require('path')
const fs = require('fs')

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/wechat_tidy.db')

let SQL = null
let db = null

// 初始化数据库（同步包装）
async function init() {
  if (db) return db

  SQL = await initSqlJs()

  // 确保 data 目录存在
  const dataDir = path.dirname(DB_PATH)
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }

  // 加载现有数据库或创建新的
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH)
    db = new SQL.Database(buffer)
  } else {
    db = new SQL.Database()
  }

  // 创建表
  createTables()

  console.log(`SQLite database initialized at: ${DB_PATH}`)
  return db
}

// 创建表
function createTables() {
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

  db.run(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      template_id TEXT NOT NULL,
      subscribed INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `)

  save()
}

// 保存数据库到文件
function save() {
  if (db) {
    const data = db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(DB_PATH, buffer)
  }
}

// 执行 SQL 并返回结果
function run(sql, params = []) {
  db.run(sql, params)
  save()
  return { changes: db.getRowsModified() }
}

// 查询单条
function get(sql, params = []) {
  const stmt = db.prepare(sql)
  stmt.bind(params)
  if (stmt.step()) {
    const row = stmt.getAsObject()
    stmt.free()
    return row
  }
  stmt.free()
  return null
}

// 查询多条
function all(sql, params = []) {
  const results = []
  const stmt = db.prepare(sql)
  stmt.bind(params)
  while (stmt.step()) {
    results.push(stmt.getAsObject())
  }
  stmt.free()
  return results
}

// 准备语句（链式调用）
function prepare(sql) {
  return {
    run: function(...params) {
      return run(sql, params)
    },
    get: function(...params) {
      return get(sql, params)
    },
    all: function(...params) {
      return all(sql, params)
    }
  }
}

module.exports = {
  init,
  run,
  get,
  all,
  prepare,
  save
}