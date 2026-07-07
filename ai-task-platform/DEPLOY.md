# AI Task Platform 部署指南

## 系统要求

- Docker 20.10+
- Docker Compose 2.0+
- 2GB+ 内存
- 10GB+ 磁盘空间

## 快速部署

### 1. 克隆项目

```bash
git clone <your-repo-url>
cd ai-task-platform
```

### 2. 配置环境变量

```bash
# 复制环境变量模板
cp backend/.env.example backend/.env

# 编辑 .env 文件，配置以下关键参数
# - JWT_SECRET: 强密码密钥
# - OPENAI_API_KEY: OpenAI API Key（可选，默认使用模拟AI）
# - DB_PASSWORD: 数据库密码
```

### 3. 启动服务

```bash
# 使用部署脚本
./deploy.sh prod

# 或手动启动
docker-compose -f docker-compose.prod.yml up -d
```

### 4. 初始化数据

```bash
# 执行数据库迁移
docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy

# 初始化演示数据（可选）
docker-compose -f docker-compose.prod.yml exec backend npx tsx scripts/init-demo-data.ts
```

### 5. 访问应用

- 前端: http://localhost
- 后端API: http://localhost:3001/api
- 健康检查: http://localhost:3001/health

## 生产环境配置

### 环境变量说明

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `NODE_ENV` | 运行环境 | production |
| `PORT` | 后端端口 | 3001 |
| `DATABASE_URL` | PostgreSQL连接字符串 | - |
| `REDIS_URL` | Redis连接字符串 | - |
| `JWT_SECRET` | JWT签名密钥 | - |
| `JWT_EXPIRES_IN` | Token过期时间 | 7d |
| `OPENAI_API_KEY` | OpenAI API Key | mock |
| `OPENAI_MODEL` | AI模型 | gpt-3.5-turbo |
| `FRONTEND_URL` | 前端URL | http://localhost |

### 安全配置

1. **修改默认密码**
   - 数据库密码
   - JWT密钥（至少32位随机字符串）

2. **启用HTTPS**
   - 配置SSL证书
   - 使用Nginx反向代理

3. **防火墙设置**
   - 开放端口: 80, 443, 3001
   - 关闭其他端口

## 云服务部署

### 阿里云部署

```bash
# 1. 购买ECS实例（推荐2核4G）
# 2. 安装Docker
curl -fsSL https://get.docker.com | sh

# 3. 安装Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 4. 部署应用
git clone <your-repo-url>
cd ai-task-platform
./deploy.sh prod
```

### 腾讯云部署

步骤与阿里云类似，使用轻量应用服务器即可。

## 监控与维护

### 查看日志

```bash
# 查看所有服务日志
docker-compose -f docker-compose.prod.yml logs -f

# 查看特定服务日志
docker-compose -f docker-compose.prod.yml logs -f backend
```

### 备份数据

```bash
# 备份数据库
docker-compose -f docker-compose.prod.yml exec postgres pg_dump -U postgres ai_task_platform > backup.sql

# 备份Redis
docker-compose -f docker-compose.prod.yml exec redis redis-cli SAVE
docker cp ai-task-platform-redis:/data/dump.rdb ./dump.rdb
```

### 更新部署

```bash
# 拉取最新代码
git pull

# 重新构建并启动
docker-compose -f docker-compose.prod.yml up -d --build

# 执行数据库迁移
docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy
```

## 故障排查

### 服务无法启动

```bash
# 检查端口占用
netstat -tlnp | grep 3001

# 检查容器状态
docker-compose -f docker-compose.prod.yml ps

# 查看详细日志
docker-compose -f docker-compose.prod.yml logs
```

### 数据库连接失败

```bash
# 检查数据库容器状态
docker-compose -f docker-compose.prod.yml ps postgres

# 进入数据库容器
docker-compose -f docker-compose.prod.yml exec postgres psql -U postgres -d ai_task_platform
```

## 性能优化

### 数据库优化

- 添加索引
- 定期清理日志
- 配置连接池

### 缓存优化

- 启用Redis缓存
- 配置合理的过期时间

### 前端优化

- 启用Gzip压缩
- 配置CDN加速
- 图片懒加载

## 联系方式

如有问题，请提交 Issue 或联系开发团队。
