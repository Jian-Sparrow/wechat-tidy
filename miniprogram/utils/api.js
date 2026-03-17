// utils/api.js - API 请求封装（自动选择云开发或独立后端）

const app = getApp()

// 根据 useCloud 配置选择 API 实现
const getApi = () => {
  if (app.globalData.useCloud) {
    return require('./api-cloud')
  }
  return require('./api-server')
}

// 统一导出接口
const request = (options) => getApi().request || Promise.resolve

// ==================== 用户相关 API ====================

const login = (...args) => getApi().login(...args)
const getUserInfo = (...args) => getApi().getUserInfo(...args)
const updateUserSettings = (...args) => getApi().updateUserSettings(...args)

// ==================== 文章相关 API ====================

const parseArticleUrl = (...args) => getApi().parseArticleUrl(...args)
const addArticle = (...args) => getApi().addArticle(...args)
const getArticleList = (...args) => getApi().getArticleList(...args)
const getArticleDetail = (...args) => getApi().getArticleDetail(...args)
const deleteArticle = (...args) => getApi().deleteArticle(...args)

// ==================== 摘要相关 API ====================

const getArticleSummary = (...args) => getApi().getArticleSummary(...args)
const generateSummary = (...args) => getApi().generateSummary(...args)

// ==================== 每日汇总相关 API ====================

const getDailySummary = (...args) => getApi().getDailySummary(...args)
const getDailySummaryList = (...args) => getApi().getDailySummaryList(...args)
const generateDailySummary = (...args) => getApi().generateDailySummary(...args)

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