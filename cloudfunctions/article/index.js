// 云函数入口文件 - 文章管理
const cloud = require('wx-server-sdk')

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

const db = cloud.database()
const _ = db.command
const axios = require('axios')

// 云函数入口函数
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()

  switch (event.action) {
    case 'parse':
      return await parseArticle(event.data.url)
    case 'add':
      return await addArticle(wxContext, event.data)
    case 'list':
      return await getArticleList(wxContext, event.data)
    case 'detail':
      return await getArticleDetail(wxContext, event.data.id)
    case 'delete':
      return await deleteArticle(wxContext, event.data.id)
    default:
      return { success: false, message: '未知操作' }
  }
}

// 解析文章
async function parseArticle(url) {
  if (!url) {
    return { success: false, message: '缺少文章链接' }
  }

  console.log('开始解析文章:', url)

  try {
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8'
      },
      timeout: 20000
    })

    const html = response.data
    console.log('获取到HTML长度:', html.length)

    // 提取标题 - 多种方式尝试
    let title = '未知标题'
    // 方式1: og:title meta
    let match = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i)
    if (match) {
      title = match[1].trim()
      console.log('从og:title提取标题:', title)
    }
    // 方式2: activity-name
    if (title === '未知标题') {
      match = html.match(/id="activity-name"[^>]*>([^<]+)</i)
      if (match) {
        title = match[1].trim()
        console.log('从activity-name提取标题:', title)
      }
    }
    // 方式3: title tag
    if (title === '未知标题') {
      match = html.match(/<title>([^<]+)<\/title>/i)
      if (match) {
        title = match[1].replace(/_微信$/, '').trim()
        console.log('从title提取标题:', title)
      }
    }

    // 提取来源
    let source = '微信公众号'
    match = html.match(/id="js_name"[^>]*>([^<]+)</i)
    if (match) {
      source = match[1].trim()
      console.log('提取来源:', source)
    } else {
      match = html.match(/<meta[^>]+property="og:site_name"[^>]+content="([^"]+)"/i)
      if (match) {
        source = match[1].trim()
        console.log('从og:site_name提取来源:', source)
      }
    }

    // 提取内容 - 改进的提取方式
    let content = ''

    // 方式1: 尝试提取 js_content 区域的内容
    const jsContentMatch = html.match(/id="js_content"[^>]*>([\s\S]+?)<script/i)
    if (jsContentMatch) {
      content = jsContentMatch[1]
      console.log('从js_content提取到内容长度(原始):', content.length)
    }

    // 方式2: 如果方式1失败，尝试提取所有文本内容
    if (!content) {
      // 提取 body 内容
      const bodyMatch = html.match(/<body[^>]*>([\s\S]+?)<\/body>/i)
      if (bodyMatch) {
        content = bodyMatch[1]
        console.log('从body提取到内容长度(原始):', content.length)
      }
    }

    // 清理HTML标签和特殊字符
    if (content) {
      content = content
        // 移除 script 和 style 标签及其内容
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        // 移除注释
        .replace(/<!--[\s\S]*?-->/g, '')
        // 将 block 标签替换为换行
        .replace(/<\/p>/gi, '\n')
        .replace(/<\/div>/gi, '\n')
        .replace(/<\/li>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        // 移除其他 HTML 标签
        .replace(/<[^>]+>/g, ' ')
        // 处理 HTML 实体
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        // 清理多余空白
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s*\n/g, '\n\n')
        .trim()
        // 限制长度
        .substring(0, 10000)

      console.log('清理后内容长度:', content.length)
    }

    // 如果仍然没有内容，使用标题作为内容（允许生成摘要）
    if (!content || content.length < 50) {
      console.log('内容太少，使用标题和来源作为内容')
      content = `${title}\n\n来源: ${source}\n\n原文链接: ${url}`
    }

    console.log('解析完成, 标题:', title, '内容长度:', content.length)

    return {
      success: true,
      data: { title, source, content, originalUrl: url }
    }
  } catch (err) {
    console.error('Parse error:', err.message)
    // 返回默认结果，让用户可以继续添加
    return {
      success: true,
      data: {
        title: '微信文章（解析失败）',
        source: '微信公众号',
        content: '无法解析文章内容，请手动输入文章内容',
        originalUrl: url,
        parseError: true
      }
    }
  }
}

// 添加文章
async function addArticle(wxContext, data) {
  const { url, title, source, content } = data

  if (!url || !title) {
    return { success: false, message: '缺少必要参数' }
  }

  try {
    // 检查是否已添加
    const existResult = await db.collection('articles').where({
      _openid: wxContext.OPENID,
      originalUrl: url
    }).count()

    if (existResult.total > 0) {
      return { success: false, message: '文章已添加过' }
    }

    // 添加文章
    const result = await db.collection('articles').add({
      data: {
        _openid: wxContext.OPENID,
        title,
        source: source || '',
        originalUrl: url,
        content: content || '',
        status: 'pending',
        addedAt: db.serverDate(),
        summarizedAt: null
      }
    })

    return { success: true, data: { id: result._id } }
  } catch (err) {
    console.error('Add article error:', err)
    return { success: false, message: '添加文章失败' }
  }
}

// 获取文章列表
async function getArticleList(wxContext, data) {
  const { page = 1, pageSize = 20, status, date } = data || {}

  try {
    let query = db.collection('articles').where({
      _openid: wxContext.OPENID
    })

    if (status) {
      query = query.where({ status })
    }

    // 获取总数
    const countResult = await query.count()

    // 获取列表
    const skip = (page - 1) * pageSize
    const listResult = await query
      .orderBy('addedAt', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get()

    // 获取今日数量
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayCountResult = await db.collection('articles').where({
      _openid: wxContext.OPENID,
      addedAt: _.gte(today)
    }).count()

    return {
      success: true,
      data: {
        list: listResult.data.map(item => ({
          id: item._id,
          title: item.title,
          source: item.source,
          originalUrl: item.originalUrl,
          status: item.status,
          addedAt: item.addedAt,
          summarizedAt: item.summarizedAt
        })),
        total: countResult.total,
        page,
        pageSize,
        todayCount: todayCountResult.total
      }
    }
  } catch (err) {
    console.error('Get article list error:', err)
    return { success: false, message: '获取文章列表失败' }
  }
}

// 获取文章详情
async function getArticleDetail(wxContext, id) {
  try {
    const result = await db.collection('articles').doc(id).get()

    if (!result.data || result.data._openid !== wxContext.OPENID) {
      return { success: false, message: '文章不存在' }
    }

    return {
      success: true,
      data: {
        id: result.data._id,
        title: result.data.title,
        source: result.data.source,
        originalUrl: result.data.originalUrl,
        content: result.data.content,
        status: result.data.status,
        addedAt: result.data.addedAt,
        summarizedAt: result.data.summarizedAt
      }
    }
  } catch (err) {
    console.error('Get article detail error:', err)
    return { success: false, message: '获取文章详情失败' }
  }
}

// 删除文章
async function deleteArticle(wxContext, id) {
  try {
    // 先检查是否属于当前用户
    const result = await db.collection('articles').doc(id).get()

    if (!result.data || result.data._openid !== wxContext.OPENID) {
      return { success: false, message: '文章不存在' }
    }

    await db.collection('articles').doc(id).remove()
    await db.collection('summaries').where({ articleId: id }).remove()

    return { success: true, message: '删除成功' }
  } catch (err) {
    console.error('Delete article error:', err)
    return { success: false, message: '删除文章失败' }
  }
}