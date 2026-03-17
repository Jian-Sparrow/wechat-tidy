// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  switch (event.action) {
    case 'login':
      return await login(wxContext)
    case 'getUserInfo':
      return await getUserInfo(wxContext)
    case 'updateSettings':
      return await updateSettings(wxContext, event.data)
    default:
      return { success: false, message: '未知操作' }
  }
}

// 登录
async function login(wxContext) {
  const openid = wxContext.OPENID

  try {
    // 查询用户
    const userResult = await db.collection('users').where({
      _openid: openid
    }).get()

    let user
    if (userResult.data.length > 0) {
      user = userResult.data[0]
    } else {
      // 创建新用户
      const result = await db.collection('users').add({
        data: {
          _openid: openid,
          nickname: '',
          avatarUrl: '',
          summaryTime: '21:00',
          pushEnabled: true,
          pushType: 'daily',
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      })
      user = { _id: result._id, _openid: openid }
    }

    return {
      success: true,
      data: {
        id: user._id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl
      }
    }
  } catch (err) {
    console.error('Login error:', err)
    return { success: false, message: '登录失败' }
  }
}

// 获取用户信息
async function getUserInfo(wxContext) {
  try {
    const result = await db.collection('users').where({
      _openid: wxContext.OPENID
    }).get()

    if (result.data.length === 0) {
      return { success: false, message: '用户不存在' }
    }

    const user = result.data[0]
    return {
      success: true,
      data: {
        id: user._id,
        nickname: user.nickname,
        avatarUrl: user.avatarUrl,
        settings: {
          summaryTime: user.summaryTime || '21:00',
          pushEnabled: user.pushEnabled !== false,
          pushType: user.pushType || 'daily'
        }
      }
    }
  } catch (err) {
    console.error('Get user info error:', err)
    return { success: false, message: '获取用户信息失败' }
  }
}

// 更新设置
async function updateSettings(wxContext, data) {
  try {
    const updateData = {
      updatedAt: db.serverDate()
    }

    if (data.summaryTime !== undefined) updateData.summaryTime = data.summaryTime
    if (data.pushEnabled !== undefined) updateData.pushEnabled = data.pushEnabled
    if (data.pushType !== undefined) updateData.pushType = data.pushType

    await db.collection('users').where({
      _openid: wxContext.OPENID
    }).update({
      data: updateData
    })

    return { success: true, message: '设置更新成功' }
  } catch (err) {
    console.error('Update settings error:', err)
    return { success: false, message: '更新设置失败' }
  }
}