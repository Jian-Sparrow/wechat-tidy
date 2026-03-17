// 云函数入口文件 - 摘要生成
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command
const axios = require('axios')

// 通义千问配置（从环境变量读取）
const LLM_API_KEY = process.env.LLM_API_KEY || ''
const LLM_API_BASE = process.env.LLM_API_BASE || 'https://dashscope.aliyuncs.com/compatible-mode/v1'
const LLM_MODEL = process.env.LLM_MODEL || 'qwen-turbo'

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  switch (event.action) {
    case 'get':
      return await getSummary(wxContext, event.data.articleId)
    case 'generate':
      return await generateSummary(wxContext, event.data.articleId)
    default:
      return { success: false, message: '未知操作' }
  }
}

// 获取摘要
async function getSummary(wxContext, articleId) {
  try {
    // 获取文章
    const articleResult = await db.collection('articles').doc(articleId).get()

    if (!articleResult.data || articleResult.data._openid !== wxContext.OPENID) {
      return { success: false, message: '文章不存在' }
    }

    // 获取摘要
    const summaryResult = await db.collection('summaries').where({
      articleId
    }).get()

    return {
      success: true,
      data: {
        article: {
          id: articleResult.data._id,
          title: articleResult.data.title,
          source: articleResult.data.source,
          originalUrl: articleResult.data.originalUrl,
          addedAt: articleResult.data.addedAt
        },
        summary: summaryResult.data.length > 0 ? {
          contentSummary: summaryResult.data[0].contentSummary,
          keyPoints: summaryResult.data[0].keyPoints || [],
          highlights: summaryResult.data[0].highlights || []
        } : null
      }
    }
  } catch (err) {
    console.error('Get summary error:', err)
    return { success: false, message: '获取摘要失败' }
  }
}

// 生成摘要
async function generateSummary(wxContext, articleId) {
  try {
    // 获取文章
    const articleResult = await db.collection('articles').doc(articleId).get()

    if (!articleResult.data || articleResult.data._openid !== wxContext.OPENID) {
      return { success: false, message: '文章不存在' }
    }

    const article = articleResult.data

    // 内容为空或太短时，使用标题生成摘要
    let content = article.content || ''
    if (content.length < 50) {
      content = `文章标题：${article.title}\n来源：${article.source}\n原文链接：${article.originalUrl || ''}`
    }

    // 调用 LLM 生成摘要
    const summary = await callLLM(article.title, content)

    // 保存摘要
    const existSummary = await db.collection('summaries').where({
      articleId
    }).get()

    if (existSummary.data.length > 0) {
      await db.collection('summaries').doc(existSummary.data[0]._id).update({
        data: {
          contentSummary: summary.contentSummary,
          keyPoints: summary.keyPoints,
          highlights: summary.highlights,
          updatedAt: db.serverDate()
        }
      })
    } else {
      await db.collection('summaries').add({
        data: {
          _openid: wxContext.OPENID,
          articleId,
          contentSummary: summary.contentSummary,
          keyPoints: summary.keyPoints,
          highlights: summary.highlights,
          createdAt: db.serverDate()
        }
      })
    }

    // 更新文章状态
    await db.collection('articles').doc(articleId).update({
      data: {
        status: 'summarized',
        summarizedAt: db.serverDate()
      }
    })

    return { success: true, data: summary }
  } catch (err) {
    console.error('Generate summary error:', err)
    return { success: false, message: '生成摘要失败' }
  }
}

// 调用 LLM API
async function callLLM(title, content) {
  if (!LLM_API_KEY) {
    // 没有配置 API Key，返回模拟数据
    return {
      contentSummary: '请先在云函数配置 LLM_API_KEY 环境变量',
      keyPoints: ['配置方法：云开发控制台 → 云函数 → summary → 配置 → 环境变量'],
      highlights: ['添加 LLM_API_KEY 变量，值为通义千问 API Key']
    }
  }

  const prompt = `请为以下文章生成一份结构化的摘要。

文章标题：${title}

请按以下JSON格式输出：
{
  "contentSummary": "100-200字的内容摘要",
  "keyPoints": ["观点1", "观点2", "观点3"],
  "highlights": ["要点1", "要点2", "要点3"]
}

要求：
1. contentSummary: 客观准确地概述文章主要内容
2. keyPoints: 3-5条核心观点
3. highlights: 3-5个关键要点或数据

文章内容：`

  try {
    const response = await axios.post(
      `${LLM_API_BASE}/chat/completions`,
      {
        model: LLM_MODEL,
        messages: [
          { role: 'system', content: '你是一位专业的内容摘要助手，擅长提炼文章要点，生成简洁准确的摘要。' },
          { role: 'user', content: `${prompt}\n\n${content}` }
        ],
        temperature: 0.7,
        max_tokens: 1500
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
        return JSON.parse(jsonMatch[0])
      }
    } catch (e) {
      console.error('Parse JSON error:', e)
    }

    return {
      contentSummary: result.substring(0, 300),
      keyPoints: [],
      highlights: []
    }
  } catch (err) {
    console.error('LLM API error:', err.response?.data || err.message)
    throw new Error('LLM 调用失败')
  }
}