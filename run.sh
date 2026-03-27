#!/bin/bash

# WebOS Share - 启动脚本 (macOS / Linux)

echo "╔════════════════════════════════════════╗"
echo "║   WebOS Share - 个人共享系统          ║"
echo "║   Personal File Sharing System        ║"
echo "╚════════════════════════════════════════╝"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未检测到 Node.js"
    echo "请从 https://nodejs.org/ 下载并安装 Node.js 14+"
    exit 1
fi

echo "✓ 已检测到 Node.js:"
echo "  版本: $(node -v)"
echo ""

# 检查依赖
echo "正在检查依赖..."
if [ ! -d "node_modules" ]; then
    echo "正在安装依赖... (这可能需要几分钟)"
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
    echo "✓ 依赖安装完成"
else
    echo "✓ 依赖已安装"
fi

echo ""
echo "════════════════════════════════════════"
echo "启动选项:"
echo "  1. 开发模式 (推荐用于测试)   - npm run dev:full"
echo "  2. 打包成 DMG (macOS 生产)    - npm run build"
echo "  3. Electron 开发模式          - npm run electron-dev"
echo "════════════════════════════════════════"
echo ""

read -p "请选择 (输入 1-3): " choice

case $choice in
    1)
        echo ""
        echo "正在启动开发服务器..."
        echo ""
        echo "  📝 前端: http://localhost:5173"
        echo "  🌐 后端: http://localhost:3000"
        echo ""
        echo "按 Ctrl+C 停止服务"
        echo ""
        npm run dev:full
        ;;
    2)
        echo ""
        echo "正在构建应用..."
        npm run build
        echo ""
        echo "✓ 打包完成!"
        echo "文件位置: dist/WebOS Share-*.dmg"
        ;;
    3)
        echo ""
        echo "正在启动 Electron..."
        npm run electron-dev
        ;;
    *)
        echo "❌ 无效的选择"
        exit 1
        ;;
esac
