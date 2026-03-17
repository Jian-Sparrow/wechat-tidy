// utils/util.js - 通用工具函数

/**
 * 格式化时间
 * @param {Date|number|string} date 时间对象/时间戳/时间字符串
 * @param {string} format 格式化模板
 * @returns {string} 格式化后的时间字符串
 */
const formatTime = (date, format = 'YYYY-MM-DD HH:mm:ss') => {
  if (!date) return ''

  const d = new Date(date)
  if (isNaN(d.getTime())) return ''

  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const hour = String(d.getHours()).padStart(2, '0')
  const minute = String(d.getMinutes()).padStart(2, '0')
  const second = String(d.getSeconds()).padStart(2, '0')

  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hour)
    .replace('mm', minute)
    .replace('ss', second)
}

/**
 * 格式化相对时间
 * @param {Date|number|string} date 时间对象/时间戳/时间字符串
 * @returns {string} 相对时间描述
 */
const formatRelativeTime = (date) => {
  if (!date) return ''

  const d = new Date(date)
  if (isNaN(d.getTime())) return ''

  const now = new Date()
  const diff = now.getTime() - d.getTime()

  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) {
    return '刚刚'
  } else if (minutes < 60) {
    return `${minutes}分钟前`
  } else if (hours < 24) {
    return `${hours}小时前`
  } else if (days < 7) {
    return `${days}天前`
  } else {
    return formatTime(date, 'MM-DD HH:mm')
  }
}

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9)
}

/**
 * 防抖函数
 * @param {Function} fn 需要防抖的函数
 * @param {number} delay 延迟时间
 * @returns {Function} 防抖后的函数
 */
const debounce = (fn, delay = 300) => {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay)
  }
}

/**
 * 节流函数
 * @param {Function} fn 需要节流的函数
 * @param {number} interval 间隔时间
 * @returns {Function} 节流后的函数
 */
const throttle = (fn, interval = 300) => {
  let lastTime = 0
  return function (...args) {
    const now = Date.now()
    if (now - lastTime >= interval) {
      lastTime = now
      fn.apply(this, args)
    }
  }
}

/**
 * 检查是否为微信文章链接
 * @param {string} url 链接地址
 * @returns {boolean} 是否为微信文章链接
 */
const isWechatArticleUrl = (url) => {
  if (!url) return false
  return url.includes('mp.weixin.qq.com') || url.includes('weixin.qq.com')
}

/**
 * 从URL中提取文章参数
 * @param {string} url 微信文章链接
 * @returns {Object|null} 文章参数
 */
const extractArticleParams = (url) => {
  if (!url) return null

  try {
    const urlObj = new URL(url)
    const params = {}

    // 提取查询参数
    for (const [key, value] of urlObj.searchParams) {
      params[key] = value
    }

    return {
      url: url,
      biz: params.__biz || '',
      mid: params.mid || '',
      idx: params.idx || '',
      sn: params.sn || ''
    }
  } catch (e) {
    return null
  }
}

/**
 * 显示加载提示
 * @param {string} title 提示文字
 */
const showLoading = (title = '加载中...') => {
  wx.showLoading({
    title,
    mask: true
  })
}

/**
 * 隐藏加载提示
 */
const hideLoading = () => {
  wx.hideLoading()
}

/**
 * 显示成功提示
 * @param {string} title 提示文字
 */
const showSuccess = (title) => {
  wx.showToast({
    title,
    icon: 'success',
    duration: 2000
  })
}

/**
 * 显示错误提示
 * @param {string} title 提示文字
 */
const showError = (title) => {
  wx.showToast({
    title,
    icon: 'error',
    duration: 2000
  })
}

/**
 * 显示普通提示
 * @param {string} title 提示文字
 */
const showInfo = (title) => {
  wx.showToast({
    title,
    icon: 'none',
    duration: 2000
  })
}

module.exports = {
  formatTime,
  formatRelativeTime,
  generateId,
  debounce,
  throttle,
  isWechatArticleUrl,
  extractArticleParams,
  showLoading,
  hideLoading,
  showSuccess,
  showError,
  showInfo
}