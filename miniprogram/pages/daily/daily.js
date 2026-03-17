// pages/daily/daily.js
const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    todaySummary: null,
    todayArticles: 0,
    summarizedCount: 0,
    loading: true,
    generating: false
  },

  onLoad() {
    this.loadData()
  },

  onShow() {
    this.loadData()
  },

  onPullDownRefresh() {
    this.loadData().then(() => {
      wx.stopPullDownRefresh()
    })
  },

  // 加载数据
  async loadData() {
    this.setData({ loading: true })

    try {
      const today = util.formatTime(new Date(), 'YYYY-MM-DD')

      // 并行获取日报和文章列表
      const [summaryResult, articlesResult] = await Promise.all([
        api.getDailySummary(today),
        api.getArticleList({ date: today })
      ])

      const articles = articlesResult.data.list || []
      const summarizedCount = articles.filter(a => a.status === 'summarized').length

      if (summaryResult.data) {
        const summary = summaryResult.data
        this.setData({
          todaySummary: {
            ...summary,
            dateText: this.formatDateText(today)
          },
          todayArticles: articles.length,
          summarizedCount,
          loading: false
        })
      } else {
        this.setData({
          todaySummary: null,
          todayArticles: articles.length,
          summarizedCount,
          loading: false
        })
      }
    } catch (err) {
      console.error('加载日报失败:', err)
      this.setData({
        todaySummary: null,
        loading: false
      })
    }
  },

  // 格式化日期文本
  formatDateText(dateStr) {
    const date = new Date(dateStr)
    const month = date.getMonth() + 1
    const day = date.getDate()
    const weekDays = ['日', '一', '二', '三', '四', '五', '六']
    const weekDay = weekDays[date.getDay()]

    return `${month}月${day}日 周${weekDay}`
  },

  // 生成今日日报
  async onGenerateDaily() {
    const { summarizedCount, generating } = this.data

    if (generating) return

    if (summarizedCount === 0) {
      util.showInfo('请先总结文章')
      return
    }

    this.setData({ generating: true })
    util.showLoading('正在生成日报...')

    try {
      const today = util.formatTime(new Date(), 'YYYY-MM-DD')
      const result = await api.generateDailySummary(today)

      util.hideLoading()
      util.showSuccess('日报生成成功')

      // 刷新数据
      this.loadData()
    } catch (err) {
      console.error('生成日报失败:', err)
      util.hideLoading()
      util.showError(err.message || '生成日报失败')
      this.setData({ generating: false })
    }
  },

  // 点击文章
  onArticleTap(e) {
    const { id } = e.currentTarget.dataset
    wx.navigateTo({
      url: `/pages/summary/summary?articleId=${id}`
    })
  },

  // 分享
  onShareAppMessage() {
    const { todaySummary } = this.data

    return {
      title: todaySummary ? `${todaySummary.dateText} - 今日阅读汇总` : '每日阅读汇总',
      path: '/pages/daily/daily'
    }
  }
})