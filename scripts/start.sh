#!/bin/bash

# 微信文章助手 - 快速启动脚本 (SQLite 版本)
# 使用方法: ./scripts/start.sh [选项]
# 选项: --init (初始化数据库) | --all (完整初始化) | --stop (停止服务) | --status (查看状态)

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 项目根目录
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SERVER_DIR="$PROJECT_ROOT/server"

# 打印带颜色的信息
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    print_info "检查依赖..."

    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        print_error "未安装 Node.js，请先安装"
        exit 1
    fi
    print_success "Node.js: $(node -v)"

    # 检查 npm
    if ! command -v npm &> /dev/null; then
        print_error "未安装 npm，请先安装"
        exit 1
    fi
    print_success "npm: $(npm -v)"

    print_success "使用 SQLite 数据库（无需安装 MySQL）"
}

# 安装依赖
install_deps() {
    print_info "安装后端依赖..."

    cd "$SERVER_DIR"

    if [ ! -d "node_modules" ]; then
        npm install
        print_success "依赖安装完成"
    else
        print_info "检查依赖更新..."
        npm install
        print_success "依赖已更新"
    fi
}

# 初始化数据库
init_database() {
    print_info "初始化 SQLite 数据库..."

    cd "$SERVER_DIR"

    # 运行初始化脚本
    node src/config/init-sqlite.js

    print_success "数据库初始化完成"
}

# 启动后端服务
start_server() {
    print_info "启动后端服务..."

    cd "$SERVER_DIR"

    # 检查端口是否被占用
    if lsof -i:3000 &> /dev/null; then
        print_warning "端口 3000 已被占用，正在尝试关闭..."
        lsof -ti:3000 | xargs kill -9 2>/dev/null || true
        sleep 1
    fi

    # 后台启动服务
    nohup npm run dev > "$PROJECT_ROOT/logs/server.log" 2>&1 &
    SERVER_PID=$!

    echo $SERVER_PID > "$PROJECT_ROOT/logs/server.pid"

    sleep 3

    # 检查服务是否启动
    if curl -s http://localhost:3000/health > /dev/null 2>&1; then
        print_success "后端服务启动成功 (PID: $SERVER_PID)"
        print_info "API 地址: http://localhost:3000/api"
        print_info "日志文件: $PROJECT_ROOT/logs/server.log"
    else
        print_error "后端服务启动失败，请查看日志"
        cat "$PROJECT_ROOT/logs/server.log"
        exit 1
    fi
}

# 停止服务
stop_server() {
    print_info "停止后端服务..."

    if [ -f "$PROJECT_ROOT/logs/server.pid" ]; then
        PID=$(cat "$PROJECT_ROOT/logs/server.pid")
        if kill -0 $PID 2>/dev/null; then
            kill $PID
            print_success "服务已停止 (PID: $PID)"
        fi
        rm "$PROJECT_ROOT/logs/server.pid"
    else
        # 尝试通过端口查找
        if lsof -i:3000 &> /dev/null; then
            lsof -ti:3000 | xargs kill -9 2>/dev/null
            print_success "服务已停止"
        else
            print_warning "没有运行中的服务"
        fi
    fi
}

# 显示状态
show_status() {
    echo ""
    echo "================================"
    echo "     微信文章助手 - 服务状态     "
    echo "================================"

    # 后端服务状态
    if curl -s http://localhost:3000/health > /dev/null 2>&1; then
        echo -e "后端服务: ${GREEN}运行中${NC}"
        echo "  地址: http://localhost:3000"

        # 测试登录接口
        echo ""
        print_info "测试登录接口..."
        curl -s -X POST http://localhost:3000/api/auth/test-login | head -c 200
        echo ""
    else
        echo -e "后端服务: ${RED}未运行${NC}"
    fi

    # SQLite 数据库状态
    if [ -f "$SERVER_DIR/data/wechat_tidy.db" ]; then
        echo -e "SQLite:   ${GREEN}已创建${NC}"
        echo "  文件: $SERVER_DIR/data/wechat_tidy.db"
    else
        echo -e "SQLite:   ${YELLOW}未创建${NC}"
    fi

    echo ""
    echo "================================"
    echo "          调试指南              "
    echo "================================"
    echo "1. 小程序调试:"
    echo "   - 用微信开发者工具打开: $PROJECT_ROOT"
    echo "   - 勾选「详情」→「本地设置」→「不校验合法域名」"
    echo ""
    echo "2. 测试 API:"
    echo "   curl -X POST http://localhost:3000/api/auth/test-login"
    echo "   curl http://localhost:3000/api/article/list -H \"Authorization: Bearer <token>\""
    echo ""
    echo "3. 查看日志:"
    echo "   tail -f $PROJECT_ROOT/logs/server.log"
    echo ""
    echo "4. 停止服务:"
    echo "   ./scripts/start.sh --stop"
    echo "================================"
}

# 主函数
main() {
    # 创建日志目录
    mkdir -p "$PROJECT_ROOT/logs"

    case "$1" in
        --init)
            check_dependencies
            install_deps
            init_database
            ;;
        --stop)
            stop_server
            ;;
        --status)
            show_status
            ;;
        --all)
            check_dependencies
            install_deps
            init_database
            start_server
            show_status
            ;;
        *)
            check_dependencies
            install_deps
            start_server
            show_status
            ;;
    esac
}

main "$@"