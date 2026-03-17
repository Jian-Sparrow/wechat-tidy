// src/services/wechat.js - 微信服务
const axios = require('axios')

const WX_APPID = process.env.WX_APPID
const WX_SECRET = process.env.WX_SECRET

/**
 * 获取微信 access_token
 */
let accessToken = null
let tokenExpireTime = 0

async function getAccessToken() {
  if (accessToken && Date.now() < tokenExpireTime) {
    return accessToken
  }

  try {
    const response = await axios.get('https://api.weixin.qq.com/cgi-bin/token', {
      params: {
        grant_type: 'client_credential',
        appid: WX_APPID,
        secret: WX_SECRET
      }
    })

    const { access_token, expires_in, errcode, errmsg } = response.data

    if (errcode) {
      throw new Error(errmsg)
    }

    accessToken = access_token
    tokenExpireTime = Date.now() + (expires_in - 300) * 1000 // 提前5分钟过期

    return accessToken
  } catch (err) {
    console.error('Get access token error:', err)
    throw err
  }
}

/**
 * 发送订阅消息
 * @param {string} openid 用户 openid
 * @param {Object} data 消息数据
 */
async function sendSubscribeMessage(openid, data) {
  try {
    const token = await getAccessToken()

    // 替换为实际的模板ID
    const templateId = 'your_template_id'

    const response = await axios.post(
      `https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=${token}`,
      {
        touser: openid,
        template_id: templateId,
        page: '/pages/daily/daily',
        data: {
          thing1: { value: `今日收藏${data.articleCount}篇文章` },
          date2: { value: data.date },
          thing3: { value: '点击查看每日总结' }
        }
      }
    )

    const { errcode, errmsg } = response.data

    if (errcode && errcode !== 0) {
      console.error('Send subscribe message error:', errmsg)
      return false
    }

    console.log('Subscribe message sent successfully')
    return true
  } catch (err) {
    console.error('Send subscribe message error:', err)
    return false
  }
}

module.exports = {
  getAccessToken,
  sendSubscribeMessage
}