// app.js
App({
  onLaunch() {
    // 判断使用哪种模式
    const useCloud = this.globalData.useCloud

    if (useCloud) {
      // 初始化云开发
      if (wx.cloud) {
        wx.cloud.init({
          env: 'cloud1-7gb2s3pw1cac3fd7', // 替换为你的云开发环境 ID
          traceUser: true
        })
        console.log('云开发初始化成功')
      }
    }

    // 检查剪贴板
    this.checkClipboard()
  },

  globalData: {
    userInfo: null,
    isLoggedIn: false,
    clipboardUrl: null,

    // ========== 部署模式配置 ==========
    // useCloud: true  -> 使用云开发（无需服务器）
    // useCloud: false -> 使用独立后端（需要服务器部署）
    useCloud: true,

    // 独立后端 API 地址（useCloud: false 时使用）
    apiBaseUrl: 'http://localhost:3000/api',

    // 是否为开发模式
    isDev: true
  },

  // 检查剪贴板是否有微信文章链接
  checkClipboard() {
    wx.getClipboardData({
      success: (res) => {
        const content = res.data
        if (content && content.includes('mp.weixin.qq.com')) {
          this.globalData.clipboardUrl = content
        }
      },
      fail: () => {}
    })
  },

  // 用户登录
  login() {
    if (this.globalData.useCloud) {
      return this.loginCloud()
    } else {
      return this.loginServer()
    }
  },

  // 云开发登录
  loginCloud() {
    const api = require('./utils/api-cloud')
    return api.login().then(result => {
      this.globalData.userInfo = result.data
      this.globalData.isLoggedIn = true
      return result.data
    })
  },

  // 独立后端登录
  loginServer() {
    return new Promise((resolve, reject) => {
      // 开发模式使用测试登录
      if (this.globalData.isDev) {
        this.testLogin().then(resolve).catch(reject)
        return
      }

      wx.login({
        success: (res) => {
          if (res.code) {
            wx.request({
              url: `${this.globalData.apiBaseUrl}/auth/login`,
              method: 'POST',
              data: { code: res.code },
              success: (response) => {
                const data = response.data
                if (data.success) {
                  this.globalData.userInfo = data.data
                  this.globalData.isLoggedIn = true
                  wx.setStorageSync('userInfo', data.data)
                  wx.setStorageSync('token', data.token)
                  resolve(data.data)
                } else {
                  reject(new Error(data.message || '登录失败'))
                }
              },
              fail: (err) => {
                reject(err)
              }
            })
          } else {
            reject(new Error('获取登录凭证失败'))
          }
        },
        fail: (err) => {
          reject(err)
        }
      })
    })
  },

  // 测试登录（开发环境）
  testLogin() {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${this.globalData.apiBaseUrl}/auth/test-login`,
        method: 'POST',
        success: (response) => {
          const data = response.data
          if (data.success) {
            this.globalData.userInfo = data.data
            this.globalData.isLoggedIn = true
            wx.setStorageSync('userInfo', data.data)
            wx.setStorageSync('token', data.token)
            resolve(data.data)
          } else {
            reject(new Error(data.message || '测试登录失败'))
          }
        },
        fail: (err) => {
          reject(err)
        }
      })
    })
  }
})