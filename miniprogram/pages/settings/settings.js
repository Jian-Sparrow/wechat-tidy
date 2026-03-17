// pages/settings/settings.js
const app = getApp()
const api = require('../../utils/api')
const util = require('../../utils/util')

Page({
  data: {
    userInfo: null,
    settings: {
      summaryTime: '21:00',
      pushEnabled: true,
      pushType: 'daily'
    },
    subscribed: false,
    showTimePicker: false,
    currentTime: '21:00',
    showPushTypePicker: false,
    pushTypeActions: [
      { name: '每日汇总通知', value: 'daily' },
      { name: '单篇摘要通知', value: 'single' },
      { name: '两者都通知', value: 'both' }
    ]
  },

  onLoad() {
    this.loadUserInfo()
    this.loadSettings()
  },

  onShow() {
    this.checkSubscribeStatus()
  },

  // 加载用户信息
  loadUserInfo() {
    const userInfo = app.globalData.userInfo || wx.getStorageSync('userInfo')
    this.setData({ userInfo })
  },

  // 加载设置
  async loadSettings() {
    try {
      const result = await api.getUserInfo()
      if (result.data && result.data.settings) {
        this.setData({
          settings: result.data.settings,
          currentTime: result.data.settings.summaryTime
        })
      }
    } catch (err) {
      console.error('加载设置失败:', err)
    }
  },

  // 获取推送类型文本
  get pushTypeText() {
    const { settings } = this.data
    const typeMap = {
      'daily': '每日汇总',
      'single': '单篇摘要',
      'both': '全部通知'
    }
    return typeMap[settings.pushType] || '每日汇总'
  },

  // 检查订阅状态
  checkSubscribeStatus() {
    const subscribed = wx.getStorageSync('subscribed')
    this.setData({ subscribed: !!subscribed })
  },

  // 设置总结时间
  onSetTime() {
    this.setData({
      showTimePicker: true,
      currentTime: this.data.settings.summaryTime
    })
  },

  // 时间选择器关闭
  onTimePickerClose() {
    this.setData({ showTimePicker: false })
  },

  // 确认时间
  async onTimeConfirm(e) {
    const time = e.detail

    this.setData({
      'settings.summaryTime': time,
      showTimePicker: false
    })

    try {
      await api.updateUserSettings({ summaryTime: time })
      util.showSuccess('设置成功')
    } catch (err) {
      console.error('保存设置失败:', err)
      util.showError('保存失败')
    }
  },

  // 推送开关
  async onPushToggle(e) {
    const enabled = e.detail.value

    this.setData({ 'settings.pushEnabled': enabled })

    try {
      await api.updateUserSettings({ pushEnabled: enabled })
      util.showSuccess(enabled ? '已开启推送' : '已关闭推送')
    } catch (err) {
      console.error('保存设置失败:', err)
      // 恢复原状态
      this.setData({ 'settings.pushEnabled': !enabled })
      util.showError('设置失败')
    }
  },

  // 设置推送类型
  onSetPushType() {
    this.setData({ showPushTypePicker: true })
  },

  // 推送类型选择器关闭
  onPushTypePickerClose() {
    this.setData({ showPushTypePicker: false })
  },

  // 选择推送类型
  async onPushTypeSelect(e) {
    const { value } = e.detail

    this.setData({
      'settings.pushType': value,
      showPushTypePicker: false
    })

    try {
      await api.updateUserSettings({ pushType: value })
      util.showSuccess('设置成功')
    } catch (err) {
      console.error('保存设置失败:', err)
      util.showError('保存失败')
    }
  },

  // 订阅消息
  onSubscribe() {
    // 请求订阅消息授权
    wx.requestSubscribeMessage({
      tmplIds: ['your_template_id'], // 替换为实际的模板ID
      success: (res) => {
        if (res['your_template_id'] === 'accept') {
          this.setData({ subscribed: true })
          wx.setStorageSync('subscribed', true)
          util.showSuccess('订阅成功')
        } else {
          util.showInfo('您拒绝了订阅')
        }
      },
      fail: (err) => {
        console.error('订阅失败:', err)
        util.showError('订阅失败')
      }
    })
  },

  // 清除缓存
  onClearCache() {
    wx.showModal({
      title: '提示',
      content: '确定要清除缓存吗？',
      success: (res) => {
        if (res.confirm) {
          // 保留用户信息，清除其他缓存
          const userInfo = wx.getStorageSync('userInfo')
          const token = wx.getStorageSync('token')

          wx.clearStorageSync()

          if (userInfo) wx.setStorageSync('userInfo', userInfo)
          if (token) wx.setStorageSync('token', token)

          util.showSuccess('清除成功')
        }
      }
    })
  },

  // 意见反馈
  onFeedback() {
    wx.navigateTo({
      url: '/pages/feedback/feedback'
    })
  }
})