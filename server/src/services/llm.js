// src/services/llm.js - LLM 服务
const axios = require('axios')
const https = require('https')

const LLM_API_BASE = process.env.LLM_API_BASE || 'https://api.openai.com/v1'
const LLM_API_KEY = process.env.LLM_API_KEY
const LLM_MODEL = process.env.LLM_MODEL || 'gpt-3.5-turbo'

// 创建 axios 实例（开发环境禁用 SSL 验证）
const httpClient = axios.create({
  timeout: 60000,
  httpsAgent: new https.Agent({
    rejectUnauthorized: process.env.NODE_ENV === 'production'
  })
})

/**
 * 调用 LLM API
 * @param {string} prompt 提示词
 * @param {string} content 文章内容
 * @returns {string} 生成的文本
 */
async function callLLM(prompt, content) {
  if (!LLM_API_KEY) {
    throw new Error('LLM API Key 未配置')
  }

  try {
    const response = await httpClient.post(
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
        timeout: 30000
      }
    )

    return response.data.choices[0].message.content
  } catch (err) {
    console.error('LLM API error:', err.response?.data || err.message)
    throw new Error('LLM 调用失败')
  }
}

/**
 * 生成文章摘要
 * @param {string} title 文章标题
 * @param {string} content 文章内容
 * @returns {Object} 摘要结果
 */
async function generateSummary(title, content) {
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

  const result = await callLLM(prompt, content)

  try {
    // 尝试解析 JSON
    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0])
    }
  } catch (e) {
    console.error('Parse JSON error:', e)
  }

  // 解析失败，返回默认格式
  return {
    contentSummary: result.substring(0, 300),
    keyPoints: [],
    highlights: []
  }
}

/**
 * 生成每日汇总
 * @param {Array} articles 文章列表
 * @returns {Object} 每日汇总结果
 */
async function generateDailySummary(articles) {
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

  const result = await callLLM(prompt, '')

  try {
    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0])
      // 确保 articles 包含原始 ID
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
}

module.exports = {
  generateSummary,
  generateDailySummary
}