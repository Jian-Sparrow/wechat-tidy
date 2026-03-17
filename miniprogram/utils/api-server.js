// utils/api-server.js - 独立后端 API 封装

const app = getApp()

/**
 * 基础请求方法
 */
const request = (options) => {
  const { url, method = 'GET', data = {}, header = {} } = options

  const token = wx.getStorageSync('token')
  if (token) {
    header['Authorization'] = `Bearer ${token}`
  }

  return new Promise((resolve, reject) => {
    wx.request({
      url: `${app.globalData.apiBaseUrl}${url}`,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        ...header
      },
      success: (res) => {
        if (res.statusCode === 200) {
          if (res.data.success) {
            resolve(res.data)
          } else {
            reject(new Error(res.data.message || '请求失败'))
          }
        } else if (res.statusCode === 401) {
          wx.removeStorageSync('token')
          wx.removeStorageSync('userInfo')
          app.globalData.isLoggedIn = false
          app.globalData.userInfo = null
          reject(new Error('请先登录'))
        } else {
          reject(new Error(`请求错误: ${res.statusCode}`))
        }
      },
      fail: (err) => {
        reject(new Error(err.errMsg || '网络请求失败'))
      }
    })
  })
}

// ==================== 用户相关 API ====================

const login = (code) => {
  return request({
    url: '/auth/login',
    method: 'POST',
    data: { code }
  })
}

const testLogin = () => {
  return request({
    url: '/auth/test-login',
    method: 'POST',
    data: {}
  })
}

const getUserInfo = () => {
  return request({
    url: '/user/info'
  })
}

const updateUserSettings = (settings) => {
  return request({
    url: '/user/settings',
    method: 'PUT',
    data: settings
  })
}

// ==================== 文章相关 API ====================

const parseArticleUrl = (url) => {
  return request({
    url: '/article/parse',
    method: 'POST',
    data: { url }
  })
}

const addArticle = (article) => {
  return request({
    url: '/article/add',
    method: 'POST',
    data: article
  })
}

const getArticleList = (params = {}) => {
  const { page = 1, pageSize = 20, status = '', date = '' } = params
  return request({
    url: '/article/list',
    method: 'GET',
    data: { page, pageSize, status, date }
  })
}

const getArticleDetail = (articleId) => {
  return request({
    url: `/article/${articleId}`,
    method: 'GET'
  })
}

const deleteArticle = (articleId) => {
  return request({
    url: `/article/${articleId}`,
    method: 'DELETE'
  })
}

// ==================== 摘要相关 API ====================

const getArticleSummary = (articleId) => {
  return request({
    url: `/summary/${articleId}`,
    method: 'GET'
  })
}

const generateSummary = (articleId) => {
  return request({
    url: `/summary/generate/${articleId}`,
    method: 'POST'
  })
}

// ==================== 每日汇总相关 API ====================

const getDailySummary = (date) => {
  return request({
    url: '/daily/summary',
    method: 'GET',
    data: { date }
  })
}

const getDailySummaryList = (params = {}) => {
  const { page = 1, pageSize = 20 } = params
  return request({
    url: '/daily/list',
    method: 'GET',
    data: { page, pageSize }
  })
}

const generateDailySummary = (date) => {
  return request({
    url: '/daily/generate',
    method: 'POST',
    data: { date }
  })
}

module.exports = {
  request,
  // 用户相关
  login,
  testLogin,
  getUserInfo,
  updateUserSettings,
  // 文章相关
  parseArticleUrl,
  addArticle,
  getArticleList,
  getArticleDetail,
  deleteArticle,
  // 摘要相关
  getArticleSummary,
  generateSummary,
  // 每日汇总相关
  getDailySummary,
  getDailySummaryList,
  generateDailySummary
}