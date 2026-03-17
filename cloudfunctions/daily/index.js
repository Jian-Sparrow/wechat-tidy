// 云函数入口文件 - 每日汇总
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command
const axios = require('axios')

// 通义千问配置
const LLM_API_KEY = process.env.LLM_API_KEY || ''
const LLM_API_BASE = process.env.LLM_API_BASE || 'https://dashscope.aliyuncs.com/compatible-mode/v1'
const LLM_MODEL = process.env.LLM_MODEL || 'qwen-turbo'

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  switch (event.action) {
    case 'get':
      return await getDailySummary(wxContext, event.data.date)
    case 'list':
      return await getDailySummaryList(wxContext, event.data)
    case 'generate':
      return await generateDailySummary(wxContext, event.data.date)
    default:
      return { success: false, message: '未知操作' }
  }
}

// 获取每日汇总
async function getDailySummary(wxContext, date) {
  const targetDate = date || formatDate(new Date())

  try {
    const result = await db.collection('daily_summaries').where({
      _openid: wxContext.OPENID,
      summaryDate: targetDate
    }).get()

    if (result.data.length === 0) {
      return { success: true, data: null }
    }

    const summary = result.data[0]

    return {
      success: true,
      data: {
        date: summary.summaryDate,
        overview: summary.overview,
        topics: summary.topics || [],
        articles: summary.articles || [],
        insights: summary.insights,
        articleCount: summary.articleCount
      }
    }
  } catch (err) {
    console.error('Get daily summary error:', err)
    return { success: false, message: '获取每日汇总失败' }
  }
}

// 获取每日汇总列表
async function getDailySummaryList(wxContext, data) {
  const { page = 1, pageSize = 20 } = data || {}

  try {
    const skip = (page - 1) * pageSize
    const result = await db.collection('daily_summaries')
      .where({ _openid: wxContext.OPENID })
      .orderBy('summaryDate', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get()

    return {
      success: true,
      data: result.data.map(s => ({
        date: s.summaryDate,
        articleCount: s.articleCount,
        overview: s.overview
      }))
    }
  } catch (err) {
    console.error('Get daily summary list error:', err)
    return { success: false, message: '获取列表失败' }
  }
}

// 生成每日汇总
async function generateDailySummary(wxContext, date) {
  const targetDate = date || formatDate(new Date())

  try {
    // 获取当天已总结的文章
    const todayStart = new Date(targetDate)
    todayStart.setHours(0, 0, 0, 0)

    const todayEnd = new Date(targetDate)
    todayEnd.setHours(23, 59, 59, 999)

    const articlesResult = await db.collection('articles').where({
      _openid: wxContext.OPENID,
      status: 'summarized',
      addedAt: _.gte(todayStart).and(_.lte(todayEnd))
    }).get()

    const articles = articlesResult.data

    if (articles.length === 0) {
      return { success: false, message: '今天还没有已总结的文章' }
    }

    // 获取文章摘要
    const articlesWithSummary = []
    for (const article of articles) {
      const summaryResult = await db.collection('summaries').where({
        articleId: article._id
      }).get()

      articlesWithSummary.push({
        id: article._id,
        title: article.title,
        source: article.source,
        content_summary: summaryResult.data.length > 0 ? summaryResult.data[0].contentSummary : ''
      })
    }

    // 调用 LLM 生成每日汇总
    const dailySummary = await callLLM(articlesWithSummary)

    // 保存每日汇总
    const existResult = await db.collection('daily_summaries').where({
      _openid: wxContext.OPENID,
      summaryDate: targetDate
    }).get()

    if (existResult.data.length > 0) {
      await db.collection('daily_summaries').doc(existResult.data[0]._id).update({
        data: {
          overview: dailySummary.overview,
          topics: dailySummary.topics,
          articles: dailySummary.articles,
          insights: dailySummary.insights,
          articleCount: articles.length,
          updatedAt: db.serverDate()
        }
      })
    } else {
      await db.collection('daily_summaries').add({
        data: {
          _openid: wxContext.OPENID,
          summaryDate: targetDate,
          overview: dailySummary.overview,
          topics: dailySummary.topics,
          articles: dailySummary.articles,
          insights: dailySummary.insights,
          articleCount: articles.length,
          createdAt: db.serverDate()
        }
      })
    }

    return { success: true, data: dailySummary }
  } catch (err) {
    console.error('Generate daily summary error:', err)
    return { success: false, message: '生成每日汇总失败' }
  }
}

// 调用 LLM API
async function callLLM(articles) {
  if (!LLM_API_KEY) {
    return {
      overview: '请先配置 LLM_API_KEY 环境变量',
      topics: ['配置方法'],
      articles: articles.map(a => ({
        id: a.id,
        title: a.title,
        briefSummary: a.content_summary?.substring(0, 50) || ''
      })),
      insights: '在云函数环境变量中添加 LLM_API_KEY'
    }
  }

  const articlesInfo = articles.map((a, i) => `
${i + 1}. ${a.title}
   来源: ${a.source}
   摘要: ${a.content_summary || '暂无摘要'}
`).join('\n')

  const prompt = `请为用户今天收藏的 ${articles.length} 篇文章生成一份每日汇总。

文章列表：
${articlesInfo}

请按以下JSON格式输出：
{
  "overview": "100字左右的今日概览，概述今天收藏文章的整体主题和领域",
  "topics": ["主题1", "主题2"],
  "articles": [
    {"id": "文章ID", "title": "标题", "briefSummary": "50字精简摘要"}
  ],
  "insights": "100-150字的今日启发，综合所有文章提炼有价值的信息和建议"
}

要求：
1. overview: 突出文章间的关联和主题
2. topics: 2-3个主要话题标签
3. articles: 每篇文章的精简摘要
4. insights: 提供综合性的价值输出`

  try {
    const response = await axios.post(
      `${LLM_API_BASE}/chat/completions`,
      {
        model: LLM_MODEL,
        messages: [
          { role: 'system', content: '你是一位专业的内容分析师。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${LLM_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    )

    const result = response.data.choices[0].message.content

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        parsed.articles = parsed.articles.map((a, i) => ({
          ...a,
          id: articles[i]?.id || a.id
        }))
        return parsed
      }
    } catch (e) {
      console.error('Parse JSON error:', e)
    }

    return {
      overview: result.substring(0, 200),
      topics: [],
      articles: articles.map(a => ({
        id: a.id,
        title: a.title,
        briefSummary: a.content_summary?.substring(0, 80) || ''
      })),
      insights: ''
    }
  } catch (err) {
    console.error('LLM API error:', err.response?.data || err.message)
    throw new Error('LLM 调用失败')
  }
}

// 格式化日期
function formatDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}