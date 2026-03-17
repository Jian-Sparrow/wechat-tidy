# 微信文章助手 MVP

一款帮助用户整理和消化微信收藏文章的智能小程序，通过定时总结推送，解决"收藏即埋葬"的信息囤积问题。

## 项目结构

```
wechat_tidy/
├── docs/
│   ├── PRD.md              # 产品需求文档
│   ├── DEPLOY.md           # 独立服务器部署指南
│   └── CLOUD_DEPLOY.md     # 云开发部署指南
├── miniprogram/            # 小程序前端
├── server/                 # 独立后端服务（SQLite 方案）
├── cloudfunctions/         # 云函数（云开发方案）
├── scripts/
│   ├── start.sh            # 本地启动脚本
│   ├── deploy.sh           # 服务器部署脚本
│   └── upload.sh           # 代码上传脚本
└── project.config.json     # 小程序项目配置
```

## 技术栈

| 组件 | 技术 |
|-----|------|
| 前端 | 微信小程序原生 |
| 后端（独立部署） | Node.js + Express |
| 后端（云开发） | 微信云函数 |
| 数据库（独立部署） | SQLite (sql.js) |
| 数据库（云开发） | 微信云数据库 |
| 大模型 | 通义千问 (Qwen) |

## 部署方案对比

| 对比项 | 云开发 | 独立服务器 |
|-------|--------|----------|
| 服务器 | ❌ 不需要 | ✅ 需要 |
| 域名+SSL | ❌ 不需要 | ✅ 需要 |
| 月费用 | 免费 | ¥60+ |
| 部署难度 | 简单 | 中等 |
| 扩展性 | 一般 | 好 |
| 适用场景 | MVP/小规模 | 大规模/定制需求 |

## 快速开始

### 方式一：云开发（推荐）

**无需服务器，免费上线！**

详细步骤见 [云开发部署指南](docs/CLOUD_DEPLOY.md)

```bash
# 1. 开通云开发
# 2. 创建数据库集合
# 3. 上传云函数
# 4. 配置通义千问 API Key
# 5. 提交审核
```

### 方式二：独立服务器

详细步骤见 [独立服务器部署指南](docs/DEPLOY.md)

```bash
# 本地开发
./scripts/start.sh --all

# 服务器部署
./scripts/deploy.sh
```

## 切换部署模式

编辑 `miniprogram/app.js`：

```javascript
globalData: {
  // useCloud: true  -> 使用云开发
  // useCloud: false -> 使用独立后端
  useCloud: true,

  // 独立后端 API 地址
  apiBaseUrl: 'http://localhost:3000/api',

  // 开发模式
  isDev: false
}
```

## 功能列表

- [x] 链接粘贴添加文章
- [x] 文章列表管理
- [x] 单篇摘要生成（通义千问）
- [x] 每日汇总生成
- [x] 立即总结按钮
- [x] 日报重新生成
- [x] 定时推送设置
- [x] 云开发支持
- [ ] 微信订阅消息推送
- [ ] 文章解析优化

## 费用说明

### 云开发

| 资源 | 免费额度/月 |
|-----|------------|
| 云函数调用 | 4万次 |
| 云数据库读 | 5万次/天 |
| 云数据库写 | 3万次/天 |
| 云存储 | 5GB |

**对于每天 100 个活跃用户，免费额度完全够用！**

### 独立服务器

| 项目 | 月费用 |
|-----|--------|
| 云服务器 (2核4G) | ¥50-100 |
| 域名 | ¥50/年 |
| SSL 证书 | 免费 |
| 通义千问 API | 免费额度 |
| **合计** | **约 ¥60/月** |

## 开发指南

### 本地调试

```bash
# 启动后端服务
./scripts/start.sh

# 打开微信开发者工具
# 勾选「不校验合法域名」
# 点击「编译」运行
```

### 目录说明

```
miniprogram/
├── pages/              # 页面
│   ├── index/          # 首页（文章列表）
│   ├── summary/        # 摘要页
│   ├── daily/          # 日报页
│   ├── settings/       # 设置页
│   └── add-confirm/    # 添加确认页
├── utils/
│   ├── api.js          # API 统一入口
│   ├── api-cloud.js    # 云开发 API
│   ├── api-server.js   # 独立后端 API
│   └── util.js         # 工具函数
├── app.js
├── app.json
└── app.wxss

cloudfunctions/
├── auth/               # 用户认证
├── article/            # 文章管理
├── summary/            # 摘要生成
└── daily/              # 每日汇总
```

## License

MIT