// pages/index/index.js
const app = getApp()
const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    inputUrl: '',
    clipboardUrl: '',
    submitting: false,
    loading: true,
    loadingMore: false,
    articles: [],
    todayCount: 0,
    pendingCount: 0,
    page: 1,
    pageSize: 20,
    hasMore: true,
    showLoginDialog: false,
    summarizingAll: false
  },

  onLoad() {
    // 开发模式自动登录
    if (app.globalData.isDev && !app.globalData.isLoggedIn) {
      this.autoLogin()
    }
    this.checkClipboard()
    this.loadArticles()
  },

  // 自动登录（开发模式）
  async autoLogin() {
    try {
      await app.login()
      console.log('自动登录成功')
    } catch (err) {
      console.error('自动登录失败:', err)
    }
  },

  onShow() {
    // 每次显示页面时刷新数据
    this.loadArticles()
  },

  onPullDownRefresh() {
    this.setData({ page: 1, hasMore: true })
    this.loadArticles().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 检查剪贴板
  checkClipboard() {
    if (app.globalData.clipboardUrl) {
      this.setData({
        clipboardUrl: app.globalData.clipboardUrl
      })
    }
  },

  // 使用剪贴板链接
  useClipboardUrl() {
    this.setData({
      inputUrl: this.data.clipboardUrl,
      clipboardUrl: ''
    })
    // 清除全局剪贴板数据
    app.globalData.clipboardUrl = null
  },

  // 输入框点击
  onInputTap() {
    // 可以在这里实现自动粘贴功能
    wx.getClipboardData({
      success: (res) => {
        const content = res.data
        if (content && util.isWechatArticleUrl(content)) {
          this.setData({ inputUrl: content })
        }
      }
    })
  },

  // 输入变化
  onInputChange(e) {
    this.setData({
      inputUrl: e.detail.value
    })
  },

  // 提交链接
  async onSubmit() {
    const { inputUrl, submitting } = this.data

    console.log('onSubmit called, inputUrl:', inputUrl, 'submitting:', submitting)

    if (!inputUrl) {
      util.showInfo('请先输入文章链接')
      return
    }

    if (submitting) return

    // 验证链接
    if (!util.isWechatArticleUrl(inputUrl)) {
      util.showError('请输入有效的微信文章链接')
      return
    }

    // 开发模式下自动登录
    if (!app.globalData.isLoggedIn && app.globalData.isDev) {
      try {
        await app.login()
      } catch (err) {
        console.error('登录失败:', err)
      }
    }

    // 再次检查登录状态
    if (!app.globalData.isLoggedIn) {
      util.showInfo('请先登录')
      return
    }

    this.setData({ submitting: true })
    util.showLoading('解析中...')

    try {
      // 解析文章链接
      console.log('正在解析文章链接:', inputUrl)
      const parseResult = await api.parseArticleUrl(inputUrl)
      console.log('解析结果:', parseResult)

      // 跳转到确认页
      wx.navigateTo({
        url: `/pages/add-confirm/add-confirm?url=${encodeURIComponent(inputUrl)}&title=${encodeURIComponent(parseResult.data.title)}&source=${encodeURIComponent(parseResult.data.source)}`
      })

      this.setData({ inputUrl: '' })
    } catch (err) {
      console.error('解析失败:', err)
      util.showError(err.message || '解析失败，请稍后重试')
    } finally {
      this.setData({ submitting: false })
      util.hideLoading()
    }
  },

  // 加载文章列表
  async loadArticles() {
    const { page, pageSize, articles } = this.data

    this.setData({ loading: page === 1, loadingMore: page > 1 })

    try {
      const result = await api.getArticleList({ page, pageSize })
      const newArticles = result.data.list.map(item => ({
        ...item,
        addedAtText: util.formatRelativeTime(item.addedAt)
      }))

      this.setData({
        articles: page === 1 ? newArticles : [...articles, ...newArticles],
        todayCount: result.data.todayCount,
        pendingCount: newArticles.filter(a => a.status === 'pending').length,
        hasMore: newArticles.length >= pageSize,
        loading: false,
        loadingMore: false
      })
    } catch (err) {
      console.error('加载文章失败:', err)
      this.setData({ loading: false, loadingMore: false })
      if (err.message === '请先登录') {
        // 未登录，显示空状态
        this.setData({ articles: [] })
      } else {
        util.showError('加载失败')
      }
    }
  },

  // 加载更多
  loadMore() {
    if (!this.data.hasMore || this.data.loadingMore) return

    this.setData({ page: this.data.page + 1 })
    this.loadArticles()
  },

  // 点击文章
  onArticleTap(e) {
    const { id } = e.currentTarget.dataset
    const article = this.data.articles.find(a => a.id === id)

    if (article && article.status === 'summarized') {
      wx.navigateTo({
        url: `/pages/summary/summary?articleId=${id}`
      })
    } else {
      util.showInfo('文章正在总结中，请稍后再查看')
    }
  },

  // 查看摘要
  onViewSummary(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/summary/summary?articleId=${id}`
    })
  },

  // 查看原文
  onViewOriginal(e) {
    const { url } = e.currentTarget.dataset
    if (!url) {
      util.showInfo('暂无原文链接')
      return
    }

    // 复制链接到剪贴板
    wx.setClipboardData({
      data: url,
      success: () => {
        util.showSuccess('链接已复制，请在浏览器中打开')
      }
    })
  },

  // 登录确认
  async onLoginConfirm() {
    try {
      await app.login()
      this.setData({ showLoginDialog: false })
      // 重新提交
      this.onSubmit()
    } catch (err) {
      util.showError('登录失败，请重试')
    }
  },

  // 取消登录
  onLoginCancel() {
    this.setData({ showLoginDialog: false })
  },

  // 立即总结单篇文章
  async onSummarizeOne(e) {
    const { id } = e.currentTarget.dataset
    const article = this.data.articles.find(a => a.id === id)

    if (!article) return

    util.showLoading('正在生成摘要...')

    try {
      const result = await api.generateSummary(id)

      util.hideLoading()
      util.showSuccess('摘要生成成功')

      // 刷新列表
      this.loadArticles()
    } catch (err) {
      util.hideLoading()
      console.error('生成摘要失败:', err)
      util.showError(err.message || '生成摘要失败')
    }
  },

  // 立即总结全部待总结文章
  async onSummarizeAll() {
    const { articles, summarizingAll } = this.data

    if (summarizingAll) return

    const pendingArticles = articles.filter(a => a.status === 'pending')

    if (pendingArticles.length === 0) {
      util.showInfo('没有待总结的文章')
      return
    }

    this.setData({ summarizingAll: true })
    util.showLoading(`正在总结 ${pendingArticles.length} 篇文章...`)

    let successCount = 0
    let failCount = 0

    for (const article of pendingArticles) {
      try {
        await api.generateSummary(article.id)
        successCount++
      } catch (err) {
        console.error(`总结文章 ${article.id} 失败:`, err)
        failCount++
      }
    }

    util.hideLoading()

    if (successCount > 0) {
      util.showSuccess(`成功总结 ${successCount} 篇文章`)
    }

    if (failCount > 0) {
      util.showInfo(`${failCount} 篇文章总结失败`)
    }

    this.setData({ summarizingAll: false })

    // 刷新列表
    this.loadArticles()
  }
})