# AI Task Platform Windows 部署脚本

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("dev", "prod")]
    [string]$Environment = "dev"
)

Write-Host "========================================" -ForegroundColor Green
Write-Host "  AI Task Platform 部署脚本" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host "部署环境: $Environment" -ForegroundColor Yellow

# 开发环境部署
if ($Environment -eq "dev") {
    Write-Host "启动开发环境..." -ForegroundColor Green
    
    # 安装后端依赖
    Write-Host "安装后端依赖..." -ForegroundColor Yellow
    Set-Location backend
    npm install
    
    # 生成Prisma客户端
    Write-Host "生成Prisma客户端..." -ForegroundColor Yellow
    npx prisma generate
    
    # 运行数据库迁移
    Write-Host "运行数据库迁移..." -ForegroundColor Yellow
    npx prisma migrate dev --name init
    
    Set-Location ..
    
    # 安装前端依赖
    Write-Host "安装前端依赖..." -ForegroundColor Yellow
    Set-Location frontend
    npm install
    Set-Location ..
    
    Write-Host "开发环境准备完成！" -ForegroundColor Green
    Write-Host "请手动启动服务:" -ForegroundColor Yellow
    Write-Host "  后端: cd backend; npm run dev"
    Write-Host "  前端: cd frontend; npm run dev"
}

# 生产环境部署
if ($Environment -eq "prod") {
    Write-Host "启动生产环境..." -ForegroundColor Green
    
    # 检查Docker是否安装
    if (!(Get-Command docker -ErrorAction SilentlyContinue)) {
        Write-Host "错误: Docker未安装" -ForegroundColor Red
        exit 1
    }
    
    if (!(Get-Command docker-compose -ErrorAction SilentlyContinue)) {
        Write-Host "错误: Docker Compose未安装" -ForegroundColor Red
        exit 1
    }
    
    # 创建环境变量文件
    if (!(Test-Path .env)) {
        Write-Host "创建环境变量文件..." -ForegroundColor Yellow
        @"
# 数据库配置
DB_USER=postgres
DB_PASSWORD=your_secure_password_here

# JWT密钥（请修改为强密码）
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# OpenAI配置（可选）
OPENAI_API_KEY=mock
OPENAI_MODEL=gpt-3.5-turbo

# 前端URL
FRONTEND_URL=http://localhost
"@ | Out-File -FilePath .env -Encoding UTF8
        Write-Host "请编辑 .env 文件，设置安全的密码" -ForegroundColor Yellow
    }
    
    # 构建并启动服务
    Write-Host "构建Docker镜像..." -ForegroundColor Yellow
    docker-compose -f docker-compose.prod.yml build
    
    Write-Host "启动服务..." -ForegroundColor Yellow
    docker-compose -f docker-compose.prod.yml up -d
    
    # 等待数据库启动
    Write-Host "等待数据库启动..." -ForegroundColor Yellow
    Start-Sleep -Seconds 10
    
    # 运行数据库迁移
    Write-Host "运行数据库迁移..." -ForegroundColor Yellow
    docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy
    
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "  生产环境部署完成！" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "访问地址:" -ForegroundColor Yellow
    Write-Host "  前端: http://localhost"
    Write-Host "  后端API: http://localhost:3001/api"
    Write-Host "  健康检查: http://localhost:3001/health"
    Write-Host ""
    Write-Host "查看日志:" -ForegroundColor Yellow
    Write-Host "  docker-compose -f docker-compose.prod.yml logs -f"
    Write-Host ""
    Write-Host "停止服务:" -ForegroundColor Yellow
    Write-Host "  docker-compose -f docker-compose.prod.yml down"
}
