// pages/add-confirm/add-confirm.js
const app = getApp()
const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    url: '',
    article: null,
    loading: true,
    submitting: false,
    error: ''
  },

  onLoad(options) {
    const { url, title, source } = options

    if (url) {
      this.setData({ url: decodeURIComponent(url) })

      if (title && source) {
        // 已有解析结果
        this.setData({
          article: {
            title: decodeURIComponent(title),
            source: decodeURIComponent(source),
            cover: ''
          },
          loading: false
        })
      } else {
        // 需要重新解析
        this.parseArticle()
      }
    } else {
      this.setData({
        error: '缺少文章链接',
        loading: false
      })
    }
  },

  // 解析文章
  async parseArticle() {
    this.setData({ loading: true, error: '' })

    try {
      const result = await api.parseArticleUrl(this.data.url)
      this.setData({
        article: result.data,
        loading: false
      })
    } catch (err) {
      console.error('解析失败:', err)
      this.setData({
        error: err.message || '解析失败，请检查链接是否正确',
        loading: false
      })
    }
  },

  // 重试
  onRetry() {
    this.parseArticle()
  },

  // 取消
  onCancel() {
    wx.navigateBack()
  },

  // 确认添加
  async onConfirm() {
    const { url, article, submitting } = this.data

    if (!article || submitting) return

    this.setData({ submitting: true })
    util.showLoading('添加中...')

    try {
      await api.addArticle({
        url,
        title: article.title,
        source: article.source,
        cover: article.cover
      })

      util.hideLoading()
      util.showSuccess('添加成功')

      // 延迟返回，让用户看到成功提示
      setTimeout(() => {
        wx.navigateBack()
      }, 1000)
    } catch (err) {
      console.error('添加失败:', err)
      util.hideLoading()
      util.showError(err.message || '添加失败，请重试')
      this.setData({ submitting: false })
    }
  }
})