#!/bin/bash

# AI Task Platform 部署脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  AI Task Platform 部署脚本${NC}"
echo -e "${GREEN}========================================${NC}"

# 检查参数
ENV=${1:-dev}

if [ "$ENV" != "dev" ] && [ "$ENV" != "prod" ]; then
    echo -e "${RED}错误: 请指定环境参数 'dev' 或 'prod'${NC}"
    echo "用法: ./deploy.sh [dev|prod]"
    exit 1
fi

echo -e "${YELLOW}部署环境: $ENV${NC}"

# 开发环境部署
if [ "$ENV" == "dev" ]; then
    echo -e "${GREEN}启动开发环境...${NC}"
    
    # 安装后端依赖
    echo -e "${YELLOW}安装后端依赖...${NC}"
    cd backend
    npm install
    
    # 生成Prisma客户端
    echo -e "${YELLOW}生成Prisma客户端...${NC}"
    npx prisma generate
    
    # 运行数据库迁移
    echo -e "${YELLOW}运行数据库迁移...${NC}"
    npx prisma migrate dev --name init || true
    
    cd ..
    
    # 安装前端依赖
    echo -e "${YELLOW}安装前端依赖...${NC}"
    cd frontend
    npm install
    cd ..
    
    echo -e "${GREEN}开发环境准备完成！${NC}"
    echo -e "${YELLOW}请手动启动服务:${NC}"
    echo "  后端: cd backend && npm run dev"
    echo "  前端: cd frontend && npm run dev"
fi

# 生产环境部署
if [ "$ENV" == "prod" ]; then
    echo -e "${GREEN}启动生产环境...${NC}"
    
    # 检查Docker是否安装
    if ! command -v docker &> /dev/null; then
        echo -e "${RED}错误: Docker未安装${NC}"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        echo -e "${RED}错误: Docker Compose未安装${NC}"
        exit 1
    fi
    
    # 创建环境变量文件
    if [ ! -f .env ]; then
        echo -e "${YELLOW}创建环境变量文件...${NC}"
        cat > .env << EOF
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
EOF
        echo -e "${YELLOW}请编辑 .env 文件，设置安全的密码${NC}"
    fi
    
    # 构建并启动服务
    echo -e "${YELLOW}构建Docker镜像...${NC}"
    docker-compose -f docker-compose.prod.yml build
    
    echo -e "${YELLOW}启动服务...${NC}"
    docker-compose -f docker-compose.prod.yml up -d
    
    # 等待数据库启动
    echo -e "${YELLOW}等待数据库启动...${NC}"
    sleep 10
    
    # 运行数据库迁移
    echo -e "${YELLOW}运行数据库迁移...${NC}"
    docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy || true
    
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}  生产环境部署完成！${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo -e "${YELLOW}访问地址:${NC}"
    echo "  前端: http://localhost"
    echo "  后端API: http://localhost:3001/api"
    echo "  健康检查: http://localhost:3001/health"
    echo ""
    echo -e "${YELLOW}查看日志:${NC}"
    echo "  docker-compose -f docker-compose.prod.yml logs -f"
    echo ""
    echo -e "${YELLOW}停止服务:${NC}"
    echo "  docker-compose -f docker-compose.prod.yml down"
fi
