// src/services/parser.js - 文章解析服务
const axios = require('axios')
const cheerio = require('cheerio')

// 创建 axios 实例（开发环境禁用 SSL 验证）
const http = axios.create({
  timeout: 15000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 13_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.0'
  },
  // 开发环境禁用 SSL 验证
  httpsAgent: new (require('https').Agent)({
    rejectUnauthorized: process.env.NODE_ENV === 'production'
  })
})

/**
 * 解析微信文章
 * @param {string} url 文章链接
 * @returns {Object} 文章信息
 */
async function parseArticle(url) {
  try {
    console.log('正在解析文章:', url)

    const response = await http.get(url)

    const $ = cheerio.load(response.data)

    // 提取标题
    const title = $('#activity-name').text().trim() ||
                  $('meta[property="og:title"]').attr('content') ||
                  $('title').text().trim() ||
                  '未知标题'

    // 提取来源
    const source = $('#js_name').text().trim() ||
                   $('meta[name="author"]').attr('content') ||
                   '微信公众号'

    // 提取封面
    const cover = $('meta[property="og:image"]').attr('content') ||
                  $('#js_cover').attr('data-src') ||
                  ''

    // 提取正文内容
    const contentElement = $('#js_content')

    // 提取纯文本内容（用于摘要）
    let plainText = ''
    if (contentElement.length) {
      plainText = contentElement.text()
        .replace(/\s+/g, ' ')
        .trim()
        .substring(0, 8000) // 限制长度
    }

    console.log('解析成功:', { title, source, contentLength: plainText.length })

    return {
      title,
      source,
      cover,
      content: plainText,
      originalUrl: url
    }
  } catch (err) {
    console.error('Parse article error:', err.message)

    // 如果网络请求失败，返回一个模拟结果，让用户可以继续添加
    if (err.code === 'ENOTFOUND' || err.code === 'ETIMEDOUT' || err.message.includes('certificate')) {
      // 从 URL 中提取基本信息
      return {
        title: '微信文章（无法获取标题，请手动修改）',
        source: '微信公众号',
        cover: '',
        content: '',
        originalUrl: url,
        parseError: true
      }
    }

    throw new Error('解析文章失败，请检查链接是否正确')
  }
}

module.exports = {
  parseArticle
}