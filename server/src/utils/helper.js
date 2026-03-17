// src/utils/helper.js - 工具函数

/**
 * 生成唯一ID
 * @returns {string} 唯一ID
 */
function generateId() {
  const { v4: uuidv4 } = require('uuid')
  return uuidv4().replace(/-/g, '').substring(0, 24)
}

/**
 * 格式化时间
 * @param {Date} date 日期
 * @param {string} format 格式
 * @returns {string} 格式化后的时间
 */
function formatTime(date, format = 'YYYY-MM-DD HH:mm:ss') {
  const d = new Date(date)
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

module.exports = {
  generateId,
  formatTime
}