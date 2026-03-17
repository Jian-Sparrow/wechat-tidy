// pages/summary/summary.js
const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    articleId: '',
    article: null,
    summary: null,
    loading: true,
    error: ''
  },

  onLoad(options) {
    const { articleId } = options

    if (articleId) {
      this.setData({ articleId })
      this.loadSummary()
    } else {
      this.setData({
        error: '缺少文章ID',
        loading: false
      })
    }
  },

  // 加载摘要
  async loadSummary() {
    const { articleId } = this.data

    this.setData({ loading: true, error: '' })

    try {
      const result = await api.getArticleSummary(articleId)

      this.setData({
        article: {
          ...result.data.article,
          addedAtText: util.formatTime(result.data.article.addedAt, 'YYYY-MM-DD HH:mm')
        },
        summary: result.data.summary,
        loading: false
      })

      // 设置分享标题
      wx.setNavigationBarTitle({
        title: result.data.article.title || '文章摘要'
      })
    } catch (err) {
      console.error('加载摘要失败:', err)
      this.setData({
        error: err.message || '加载失败，请重试',
        loading: false
      })
    }
  },

  // 重新加载
  onRetry() {
    this.loadSummary()
  },

  // 查看原文
  onViewOriginal() {
    const { article } = this.data

    if (article && article.originalUrl) {
      // 复制链接到剪贴板
      wx.setClipboardData({
        data: article.originalUrl,
        success: () => {
          util.showSuccess('链接已复制，请在浏览器中打开')
        }
      })
    } else {
      util.showInfo('暂无原文链接')
    }
  },

  // 分享
  onShare() {
    const { article, summary } = this.data

    if (!article || !summary) return

    // 构建分享文本
    let shareText = `【${article.title}】\n\n`
    shareText += `📝 内容摘要:\n${summary.contentSummary}\n\n`

    if (summary.keyPoints && summary.keyPoints.length > 0) {
      shareText += `💡 核心观点:\n`
      summary.keyPoints.forEach((point, index) => {
        shareText += `${index + 1}. ${point}\n`
      })
    }

    // 复制到剪贴板
    wx.setClipboardData({
      data: shareText,
      success: () => {
        util.showSuccess('摘要已复制，可粘贴分享')
      }
    })
  },

  // 分享给好友
  onShareAppMessage() {
    const { article } = this.data

    return {
      title: article ? `【摘要】${article.title}` : '文章摘要',
      path: `/pages/summary/summary?articleId=${this.data.articleId}`
    }
  }
})