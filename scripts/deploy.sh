#!/bin/bash

# 微信文章助手 - 生产环境部署脚本
# 使用方法: ./scripts/deploy.sh

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 配置变量
APP_NAME="wechat-tidy"
APP_DIR="/var/www/${APP_NAME}"
SERVER_DIR="${APP_DIR}/server"
DATA_DIR="${APP_DIR}/data"
LOGS_DIR="${APP_DIR}/logs"
GIT_REPO=""  # 如果使用 Git，填写仓库地址

# 打印函数
print_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
print_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
print_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 检查是否为 root 用户
check_root() {
    if [ "$EUID" -ne 0 ]; then
        print_error "请使用 root 用户或 sudo 执行此脚本"
        exit 1
    fi
}

# 安装依赖
install_dependencies() {
    print_info "安装系统依赖..."

    # 更新系统
    apt update

    # 安装基础工具
    apt install -y curl wget git vim

    # 安装 Node.js 18
    if ! command -v node &> /dev/null; then
        print_info "安装 Node.js 18..."
        curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
        apt install -y nodejs
    fi

    # 安装 PM2
    if ! command -v pm2 &> /dev/null; then
        print_info "安装 PM2..."
        npm install -g pm2
    fi

    # 安装 Nginx
    if ! command -v nginx &> /dev/null; then
        print_info "安装 Nginx..."
        apt install -y nginx
    fi

    print_success "依赖安装完成"
    print_info "Node.js: $(node -v)"
    print_info "npm: $(npm -v)"
    print_info "PM2: $(pm2 -v)"
}

# 创建目录
create_directories() {
    print_info "创建应用目录..."

    mkdir -p "$APP_DIR"
    mkdir -p "$DATA_DIR"
    mkdir -p "$LOGS_DIR"

    print_success "目录创建完成"
}

# 上传代码提示
upload_code_hint() {
    print_info "请上传代码到服务器："
    echo ""
    echo "方式一：本地打包上传"
    echo "  # 在本地电脑执行"
    echo "  tar -czvf ${APP_NAME}.tar.gz --exclude='node_modules' --exclude='.git' server/"
    echo "  scp ${APP_NAME}.tar.gz root@your-server-ip:${APP_DIR}/"
    echo ""
    echo "方式二：Git 克隆"
    echo "  cd ${APP_DIR}"
    echo "  git clone ${GIT_REPO} ."
    echo ""
}

# 配置环境变量
setup_env() {
    print_info "配置环境变量..."

    if [ -f "${SERVER_DIR}/.env" ]; then
        print_warning ".env 文件已存在"
        read -p "是否覆盖？(y/n): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            return
        fi
    fi

    # 生成随机 JWT Secret
    JWT_SECRET=$(openssl rand -hex 32)

    cat > "${SERVER_DIR}/.env" << EOF
# 环境配置
PORT=3000
NODE_ENV=production

# 微信小程序配置
WX_APPID=your_appid_here
WX_SECRET=your_secret_here

# JWT配置
JWT_SECRET=${JWT_SECRET}

# LLM API配置 - 通义千问
LLM_API_KEY=your_api_key_here
LLM_API_BASE=https://dashscope.aliyuncs.com/compatible-mode/v1
LLM_MODEL=qwen-turbo

# 数据库路径
DB_PATH=${DATA_DIR}/wechat_tidy.db
EOF

    print_success ".env 文件已创建"
    print_warning "请编辑 ${SERVER_DIR}/.env 填写真实的配置信息"
}

# 安装 npm 依赖
install_npm_deps() {
    print_info "安装 npm 依赖..."

    cd "$SERVER_DIR"

    if [ -f "package.json" ]; then
        npm install --production
        print_success "npm 依赖安装完成"
    else
        print_error "未找到 package.json，请先上传代码"
        exit 1
    fi
}

# 初始化数据库
init_database() {
    print_info "初始化数据库..."

    cd "$SERVER_DIR"

    if [ -f "src/config/init-sqlite.js" ]; then
        node src/config/init-sqlite.js
        print_success "数据库初始化完成"
    else
        print_warning "未找到数据库初始化脚本，跳过"
    fi
}

# 启动服务
start_service() {
    print_info "启动服务..."

    cd "$SERVER_DIR"

    # 检查是否已运行
    if pm2 list | grep -q "$APP_NAME"; then
        print_warning "服务已存在，正在重启..."
        pm2 restart "$APP_NAME"
    else
        pm2 start src/index.js --name "$APP_NAME"
        pm2 save
        pm2 startup | tail -n 1 | bash
    fi

    print_success "服务启动完成"
    pm2 list
}

# 配置 Nginx
setup_nginx() {
    print_info "配置 Nginx..."

    read -p "请输入你的域名 (如 api.example.com): " DOMAIN

    if [ -z "$DOMAIN" ]; then
        print_warning "未输入域名，跳过 Nginx 配置"
        return
    fi

    cat > /etc/nginx/sites-available/$APP_NAME << EOF
server {
    listen 80;
    server_name ${DOMAIN};

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

    # 启用配置
    ln -sf /etc/nginx/sites-available/$APP_NAME /etc/nginx/sites-enabled/

    # 测试并重载
    nginx -t && nginx -s reload

    print_success "Nginx 配置完成"

    # SSL 证书提示
    echo ""
    print_info "接下来申请 SSL 证书："
    echo "  certbot --nginx -d ${DOMAIN}"
}

# 创建备份脚本
create_backup_script() {
    print_info "创建备份脚本..."

    cat > "${APP_DIR}/backup.sh" << 'EOF'
#!/bin/bash
BACKUP_DIR="/var/backups/wechat-tidy"
DATE=$(date +%Y%m%d_%H%M%S)
DATA_FILE="/var/www/wechat-tidy/data/wechat_tidy.db"

mkdir -p $BACKUP_DIR
cp $DATA_FILE "$BACKUP_DIR/wechat_tidy_$DATE.db"
gzip "$BACKUP_DIR/wechat_tidy_$DATE.db"
find $BACKUP_DIR -name "*.gz" -mtime +7 -delete
echo "备份完成: wechat_tidy_$DATE.db.gz"
EOF

    chmod +x "${APP_DIR}/backup.sh"
    print_success "备份脚本创建完成"
}

# 主函数
main() {
    echo "========================================"
    echo "  微信文章助手 - 生产环境部署"
    echo "========================================"
    echo ""

    check_root

    # 选择操作
    echo "请选择操作："
    echo "1) 完整部署（首次部署）"
    echo "2) 更新代码（重新部署）"
    echo "3) 仅启动服务"
    echo "4) 查看状态"
    echo "5) 查看日志"
    echo ""
    read -p "请输入选项 (1-5): " -n 1 -r
    echo ""

    case $REPLY in
        1)
            install_dependencies
            create_directories
            upload_code_hint
            read -p "代码已上传？按回车继续..."
            setup_env
            install_npm_deps
            init_database
            start_service
            read -p "是否配置 Nginx？(y/n): " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                setup_nginx
            fi
            create_backup_script
            print_success "部署完成！"
            ;;
        2)
            install_npm_deps
            pm2 restart $APP_NAME
            print_success "更新完成！"
            ;;
        3)
            start_service
            ;;
        4)
            pm2 status
            pm2 logs $APP_NAME --lines 20
            ;;
        5)
            pm2 logs $APP_NAME
            ;;
        *)
            print_error "无效选项"
            exit 1
            ;;
    esac
}

main "$@"