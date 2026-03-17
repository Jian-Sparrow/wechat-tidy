#!/bin/bash

# 微信文章助手 - 本地打包上传脚本
# 在本地电脑执行，用于打包并上传到服务器

set -e

# 配置变量（请修改为你的实际配置）
SERVER_USER="root"
SERVER_IP="your-server-ip"
SERVER_DIR="/var/www/wechat-tidy"
APP_NAME="wechat-tidy"

# 颜色
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

print_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
print_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }

# 获取项目根目录
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "========================================"
echo "  微信文章助手 - 打包上传"
echo "========================================"
echo ""

# 检查配置
if [ "$SERVER_IP" = "your-server-ip" ]; then
    echo "请先编辑此脚本，配置服务器信息："
    echo "  SERVER_USER: 服务器用户名"
    echo "  SERVER_IP: 服务器 IP 地址"
    echo "  SERVER_DIR: 服务器上的应用目录"
    exit 1
fi

# 打包
print_info "打包代码..."
cd "$PROJECT_ROOT"

# 创建临时目录
TEMP_DIR=$(mktemp -d)
PACKAGE_FILE="${TEMP_DIR}/${APP_NAME}.tar.gz"

# 打包（排除不需要的文件）
tar -czvf "$PACKAGE_FILE" \
    --exclude='node_modules' \
    --exclude='.git' \
    --exclude='logs' \
    --exclude='*.log' \
    --exclude='.env' \
    --exclude='data/*.db' \
    server/

print_success "打包完成: $PACKAGE_FILE"

# 上传
print_info "上传到服务器..."
scp "$PACKAGE_FILE" "${SERVER_USER}@${SERVER_IP}:/tmp/"

# 在服务器上解压并部署
print_info "在服务器上部署..."
ssh "${SERVER_USER}@${SERVER_IP}" << 'REMOTE_SCRIPT'
set -e

APP_DIR="/var/www/wechat-tidy"
TEMP_FILE="/tmp/wechat-tidy.tar.gz"

echo "解压文件..."
cd "$APP_DIR"
tar -xzvf "$TEMP_FILE"

echo "安装依赖..."
cd server
npm install --production

echo "重启服务..."
pm2 restart wechat-tidy || pm2 start src/index.js --name wechat-tidy

echo "清理临时文件..."
rm -f "$TEMP_FILE"

echo "部署完成!"
pm2 status
REMOTE_SCRIPT

# 清理本地临时文件
rm -rf "$TEMP_DIR"

print_success "全部完成！"
echo ""
echo "查看日志: ssh ${SERVER_USER}@${SERVER_IP} 'pm2 logs wechat-tidy'"