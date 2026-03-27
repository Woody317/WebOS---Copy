@REM WebOS Share - 启动脚本 (Windows)
@REM 这个脚本会自动安装依赖并启动开发模式

@echo off
chcp 65001 > nul
cls

echo ╔════════════════════════════════════════╗
echo ║   WebOS Share - 个人共享系统         ║
echo ║   Personal File Sharing System        ║
echo ╚════════════════════════════════════════╝
echo.

REM 检查 Node.js 是否已安装
where node > nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 错误: 未检测到 Node.js
    echo 请从 https://nodejs.org/ 下载并安装 Node.js 14+
    pause
    exit /b 1
)

echo ✓ 已检测到 Node.js: 
for /f "tokens=*" %%i in ('node -v') do echo   版本: %%i

echo.
echo 正在检查依赖...

REM 检查 node_modules 是否存在
if not exist "node_modules" (
    echo 正在安装依赖... (这可能需要几分钟)
    call npm install
    if %errorlevel% neq 0 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
    echo ✓ 依赖安装完成
) else (
    echo ✓ 依赖已安装
)

echo.
echo ════════════════════════════════════════
echo 启动选项:
echo   1. 开发模式 (推荐用于测试) - npm run dev:full
echo   2. 打包成 EXE (生产环境)  - npm run build:exe
echo   3. Electron 开发模式      - npm run electron-dev
echo ════════════════════════════════════════
echo.

set /p choice="请选择 (输入 1-3): "

if "%choice%"=="1" (
    echo.
    echo 正在启动开发服务器...
    echo.
    echo   📝 前端: http://localhost:5173
    echo   🌐 后端: http://localhost:3000
    echo.
    echo 按 Ctrl+C 停止服务
    echo.
    call npm run dev:full
) else if "%choice%"=="2" (
    echo.
    echo 正在构建应用...
    call npm run build:exe
    echo.
    echo ✓ 打包完成!
    echo 文件位置: dist\WebOS Share Setup *.exe
    pause
) else if "%choice%"=="3" (
    echo.
    echo 正在启动 Electron...
    call npm run electron-dev
) else (
    echo ❌ 无效的选择
    pause
    exit /b 1
)
