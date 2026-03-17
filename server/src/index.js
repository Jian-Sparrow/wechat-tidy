// src/index.js - 入口文件
require('dotenv').config()

const express = require('express')
const cors = require('cors')
const bodyParser = require('body-parser')
const cron = require('node-cron')

const db = require('./config/database')
const authRoutes = require('./routes/auth')
const userRoutes = require('./routes/user')
const articleRoutes = require('./routes/article')
const summaryRoutes = require('./routes/summary')
const dailyRoutes = require('./routes/daily')
const { scheduleDailySummary } = require('./services/scheduler')

const app = express()
const PORT = process.env.PORT || 3000

// 中间件
app.use(cors())
app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: true }))

// 请求日志
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`)
  next()
})

// 路由
app.use('/api/auth', authRoutes)
app.use('/api/user', userRoutes)
app.use('/api/article', articleRoutes)
app.use('/api/summary', summaryRoutes)
app.use('/api/daily', dailyRoutes)

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// 错误处理
app.use((err, req, res, next) => {
  console.error('Error:', err)
  res.status(500).json({
    success: false,
    message: err.message || '服务器内部错误'
  })
})

// 初始化数据库并启动服务器
async function start() {
  try {
    // 初始化数据库
    await db.init()
    console.log('Database initialized')

    // 启动服务器
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`)

      // 启动定时任务
      scheduleDailySummary()
    })
  } catch (err) {
    console.error('Failed to start server:', err)
    process.exit(1)
  }
}

start()

module.exports = app