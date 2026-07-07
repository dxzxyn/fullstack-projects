@echo off
chcp 65001 >nul
echo ==========================================
echo    企业级RAG系统 - 一键启动脚本
echo ==========================================
echo.

:: 设置路径
set "PROJECT_DIR=%~dp0"
set "BACKEND_DIR=%PROJECT_DIR%backend"
set "FRONTEND_DIR=%PROJECT_DIR%frontend"

echo [1/4] 检查Python环境...
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未找到Python，请先安装Python 3.9+
    pause
    exit /b 1
)
echo [OK] Python已安装

echo.
echo [2/4] 安装后端依赖...
cd /d "%BACKEND_DIR%"
if not exist "venv" (
    echo 创建虚拟环境...
    python -m venv venv
)
call venv\Scripts\activate
pip install -q -r requirements.txt
if errorlevel 1 (
    echo [错误] 后端依赖安装失败
    pause
    exit /b 1
)
echo [OK] 后端依赖安装完成

echo.
echo [3/4] 检查Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo [警告] 未找到Node.js，前端将无法启动
    echo 请访问 https://nodejs.org/ 下载安装Node.js 18+
) else (
    echo [OK] Node.js已安装
    
    echo.
    echo [4/4] 安装前端依赖...
    cd /d "%FRONTEND_DIR%"
    if not exist "node_modules" (
        call npm install
        if errorlevel 1 (
            echo [错误] 前端依赖安装失败
            pause
            exit /b 1
        )
    )
    echo [OK] 前端依赖安装完成
)

echo.
echo ==========================================
echo    启动服务
echo ==========================================
echo.

:: 启动后端
echo [启动] 正在启动后端服务 (端口: 8000)...
cd /d "%BACKEND_DIR%"
start "RAG Backend" cmd /k "call venv\Scripts\activate && python -m app.main"

:: 等待后端启动
timeout /t 3 /nobreak >nul

:: 启动前端
echo [启动] 正在启动前端服务 (端口: 3000)...
cd /d "%FRONTEND_DIR%"
start "RAG Frontend" cmd /k "npm run dev"

echo.
echo ==========================================
echo    服务启动完成！
echo ==========================================
echo.
echo 请访问以下地址：
echo   前端页面: http://localhost:3000
echo   后端API:  http://127.0.0.1:8000
echo   API文档:  http://127.0.0.1:8000/docs
echo.
echo 默认账号: admin / admin123
echo.
echo 按任意键关闭此窗口（服务将继续在后台运行）
pause >nul
