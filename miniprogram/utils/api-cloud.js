// utils/api-cloud.js - 云开发 API 封装

/**
 * 调用云函数
 * @param {string} name 云函数名称
 * @param {string} action 操作类型
 * @param {Object} data 参数
 */
const callFunction = (name, action, data = {}) => {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name,
      data: { action, data },
      success: (res) => {
        if (res.result.success) {
          resolve(res.result)
        } else {
          reject(new Error(res.result.message || '请求失败'))
        }
      },
      fail: (err) => {
        reject(new Error(err.errMsg || '云函数调用失败'))
      }
    })
  })
}

// ==================== 用户相关 API ====================

const login = () => {
  return callFunction('auth', 'login')
}

const getUserInfo = () => {
  return callFunction('auth', 'getUserInfo')
}

const updateUserSettings = (data) => {
  return callFunction('auth', 'updateSettings', data)
}

// ==================== 文章相关 API ====================

const parseArticleUrl = (url) => {
  return callFunction('article', 'parse', { url })
}

const addArticle = (article) => {
  return callFunction('article', 'add', article)
}

const getArticleList = (params = {}) => {
  return callFunction('article', 'list', params)
}

const getArticleDetail = (articleId) => {
  return callFunction('article', 'detail', { id: articleId })
}

const deleteArticle = (articleId) => {
  return callFunction('article', 'delete', { id: articleId })
}

// ==================== 摘要相关 API ====================

const getArticleSummary = (articleId) => {
  return callFunction('summary', 'get', { articleId })
}

const generateSummary = (articleId) => {
  return callFunction('summary', 'generate', { articleId })
}

// ==================== 每日汇总相关 API ====================

const getDailySummary = (date) => {
  return callFunction('daily', 'get', { date })
}

const getDailySummaryList = (params = {}) => {
  return callFunction('daily', 'list', params)
}

const generateDailySummary = (date) => {
  return callFunction('daily', 'generate', { date })
}

module.exports = {
  // 用户相关
  login,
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