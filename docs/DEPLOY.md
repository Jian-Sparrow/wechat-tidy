# 微信文章助手 - 上线部署指南

> 本指南帮助你将微信小程序部署到线上环境

---

## 一、部署架构

```
┌─────────────────────────────────────────────────────────┐
│                      用户端                              │
│  ┌─────────────────────────────────────────────────┐   │
│  │              微信小程序客户端                      │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼ HTTPS
┌─────────────────────────────────────────────────────────┐
│                    云服务器                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │   Nginx     │  │  Node.js    │  │   SQLite    │     │
│  │  (反向代理)  │→│  (后端服务)  │→│  (数据存储)  │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│        │                │                               │
│        ▼                ▼                               │
│  ┌─────────────┐  ┌─────────────┐                      │
│  │  SSL 证书   │  │  通义千问   │                      │
│  │  (HTTPS)   │  │  (LLM API)  │                      │
│  └─────────────┘  └─────────────┘                      │
└─────────────────────────────────────────────────────────┘
```

---

## 二、准备工作

### 2.1 需要的资源

| 资源 | 说明 | 推荐配置 |
|-----|------|---------|
| 云服务器 | 阿里云/腾讯云/华为云 | 2核4G，40G硬盘 |
| 域名 | 用于 API 接口 | 备案域名 |
| SSL 证书 | HTTPS 必须 | Let's Encrypt 免费 |
| 微信小程序 | 已注册 | 企业/个人均可 |
| 通义千问 API | 大模型服务 | 免费额度足够测试 |

### 2.2 服务器环境要求

- 操作系统：Ubuntu 20.04 / CentOS 7+
- Node.js：v18+
- 内存：2GB+
- 硬盘：20GB+

---

## 三、服务器部署

### 3.1 连接服务器

```bash
# SSH 连接服务器
ssh root@your-server-ip
```

### 3.2 安装基础环境

```bash
# 更新系统
apt update && apt upgrade -y

# 安装 Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# 安装 PM2（进程管理）
npm install -g pm2

# 安装 Nginx
apt install -y nginx

# 安装 certbot（SSL 证书）
apt install -y certbot python3-certbot-nginx

# 验证安装
node -v
npm -v
nginx -v
```

### 3.3 创建应用目录

```bash
# 创建应用目录
mkdir -p /var/www/wechat-tidy
cd /var/www/wechat-tidy

# 创建数据目录
mkdir -p data logs
```

### 3.4 上传代码

**方式一：Git 拉取（推荐）**

```bash
# 在服务器上
cd /var/www/wechat-tidy
git clone https://github.com/your-username/wechat-tidy.git .
```

**方式二：本地打包上传**

```bash
# 在本地电脑执行
# 1. 打包代码（排除 node_modules）
tar -czvf wechat-tidy.tar.gz \
  --exclude='node_modules' \
  --exclude='.git' \
  --exclude='logs/*' \
  server/

# 2. 上传到服务器
scp wechat-tidy.tar.gz root@your-server-ip:/var/www/wechat-tidy/

# 3. 在服务器解压
ssh root@your-server-ip
cd /var/www/wechat-tidy
tar -xzvf wechat-tidy.tar.gz
```

### 3.5 配置环境变量

```bash
# 创建生产环境配置
cd /var/www/wechat-tidy/server
cp .env.example .env

# 编辑配置
vim .env
```

`.env` 生产环境配置：

```env
# 环境配置
PORT=3000
NODE_ENV=production

# 微信小程序配置
WX_APPID=你的小程序AppID
WX_SECRET=你的小程序Secret

# JWT配置（请更换为随机字符串）
JWT_SECRET=请生成一个32位随机字符串

# LLM API配置 - 通义千问
LLM_API_KEY=你的API密钥
LLM_API_BASE=https://dashscope.aliyuncs.com/compatible-mode/v1
LLM_MODEL=qwen-turbo

# 数据库路径
DB_PATH=/var/www/wechat-tidy/data/wechat_tidy.db
```

### 3.6 安装依赖并启动

```bash
cd /var/www/wechat-tidy/server

# 安装依赖
npm install

# 初始化数据库
node src/config/init-sqlite.js

# 启动服务
pm2 start src/index.js --name wechat-tidy

# 设置开机自启
pm2 startup
pm2 save

# 查看状态
pm2 status
pm2 logs wechat-tidy
```

---

## 四、Nginx 配置

### 4.1 创建 Nginx 配置

```bash
vim /etc/nginx/sites-available/wechat-tidy
```

配置内容：

```nginx
server {
    listen 80;
    server_name api.your-domain.com;  # 替换为你的域名

    # 重定向到 HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.your-domain.com;  # 替换为你的域名

    # SSL 证书（稍后配置）
    ssl_certificate /etc/letsencrypt/live/api.your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.your-domain.com/privkey.pem;

    # SSL 配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # 日志
    access_log /var/log/nginx/wechat-tidy-access.log;
    error_log /var/log/nginx/wechat-tidy-error.log;

    # 代理到 Node.js
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 4.2 启用配置

```bash
# 创建软链接
ln -s /etc/nginx/sites-available/wechat-tidy /etc/nginx/sites-enabled/

# 测试配置
nginx -t

# 重载 Nginx
nginx -s reload
```

---

## 五、SSL 证书配置

### 5.1 申请免费证书

```bash
# 使用 certbot 申请 Let's Encrypt 证书
certbot --nginx -d api.your-domain.com

# 按提示输入邮箱，同意条款
```

### 5.2 自动续期

```bash
# 测试续期
certbot renew --dry-run

# 添加定时任务自动续期
crontab -e

# 添加以下内容（每天凌晨2点检查续期）
0 2 * * * certbot renew --quiet --post-hook "nginx -s reload"
```

---

## 六、小程序配置

### 6.1 修改 API 地址

编辑 `miniprogram/app.js`：

```javascript
globalData: {
  userInfo: null,
  isLoggedIn: false,
  clipboardUrl: null,
  // 生产环境 API 地址
  apiBaseUrl: 'https://api.your-domain.com/api',
  // 关闭开发模式
  isDev: false
},
```

### 6.2 微信后台配置

登录 [微信公众平台](https://mp.weixin.qq.com/)：

1. **开发 → 开发管理 → 开发设置**
   - 服务器域名 → request 合法域名
   - 添加：`https://api.your-domain.com`

2. **开发 → 开发管理 → 开发设置**
   - 获取 AppID 和 AppSecret
   - 配置到服务器 `.env` 文件

### 6.3 上传小程序代码

1. 打开微信开发者工具
2. 点击右上角「上传」
3. 填写版本号和备注
4. 登录微信公众平台提交审核

---

## 七、运维脚本

### 7.1 部署脚本

在服务器创建 `/var/www/wechat-tidy/deploy.sh`：

```bash
#!/bin/bash

APP_DIR="/var/www/wechat-tidy"
LOG_FILE="$APP_DIR/logs/deploy.log"

echo "========================================" | tee -a $LOG_FILE
echo "部署开始: $(date)" | tee -a $LOG_FILE

cd $APP_DIR/server

# 拉取最新代码
echo "拉取代码..." | tee -a $LOG_FILE
git pull origin main

# 安装依赖
echo "安装依赖..." | tee -a $LOG_FILE
npm install --production

# 重启服务
echo "重启服务..." | tee -a $LOG_FILE
pm2 restart wechat-tidy

echo "部署完成: $(date)" | tee -a $LOG_FILE
echo "========================================" | tee -a $LOG_FILE
```

### 7.2 备份脚本

创建 `/var/www/wechat-tidy/backup.sh`：

```bash
#!/bin/bash

BACKUP_DIR="/var/backups/wechat-tidy"
DATE=$(date +%Y%m%d_%H%M%S)
DATA_FILE="/var/www/wechat-tidy/data/wechat_tidy.db"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 备份数据库
echo "备份数据库..."
cp $DATA_FILE "$BACKUP_DIR/wechat_tidy_$DATE.db"

# 压缩备份
gzip "$BACKUP_DIR/wechat_tidy_$DATE.db"

# 删除7天前的备份
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete

echo "备份完成: wechat_tidy_$DATE.db.gz"
```

### 7.3 设置定时备份

```bash
# 编辑 crontab
crontab -e

# 每天凌晨3点备份
0 3 * * * /var/www/wechat-tidy/backup.sh >> /var/www/wechat-tidy/logs/backup.log 2>&1
```

---

## 八、监控告警

### 8.1 PM2 监控

```bash
# 查看进程状态
pm2 status

# 查看日志
pm2 logs wechat-tidy

# 监控面板
pm2 monit
```

### 8.2 设置 PM2 告警（可选）

```bash
# 安装 pm2-logrotate（日志轮转）
pm2 install pm2-logrotate

# 配置日志保留
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

---

## 九、常见问题

### Q1: 小程序请求失败？

1. 检查域名是否已添加到小程序后台
2. 检查 SSL 证书是否有效
3. 检查服务器防火墙是否开放 443 端口

```bash
# 开放端口
ufw allow 80
ufw allow 443
```

### Q2: 服务启动失败？

```bash
# 查看详细错误
pm2 logs wechat-tidy --lines 100

# 检查端口占用
lsof -i:3000
```

### Q3: 数据库损坏？

```bash
# 从备份恢复
cp /var/backups/wechat-tidy/wechat_tidy_20260317.db.gz /var/www/wechat-tidy/data/
cd /var/www/wechat-tidy/data/
gunzip wechat_tidy_20260317.db.gz
mv wechat_tidy_20260317.db wechat_tidy.db
pm2 restart wechat-tidy
```

---

## 十、成本估算

### 月度成本（小规模）

| 项目 | 配置 | 月费用 |
|-----|------|--------|
| 云服务器 | 2核4G | ¥50-100 |
| 域名 | .com | ¥50/年 |
| SSL 证书 | Let's Encrypt | 免费 |
| 通义千问 | 免费100万tokens/月 | 免费 |
| **合计** | | **约 ¥60/月** |

### 用户增长后

| 用户量 | 建议配置 | 月费用 |
|-------|---------|--------|
| < 5000 | 当前方案 | ¥60-100 |
| 5000-10000 | 4核8G | ¥200-300 |
| > 10000 | 迁移云数据库 + 负载均衡 | ¥500+ |

---

## 十一、安全检查清单

- [ ] 服务器 SSH 禁用密码登录，使用密钥
- [ ] 服务器防火墙只开放必要端口
- [ ] JWT_SECRET 使用随机字符串
- [ ] 数据库定期备份
- [ ] API 限流（防止滥用）
- [ ] 错误日志不暴露敏感信息

---

*部署完成后，记得测试完整的用户流程！*