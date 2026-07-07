# AI Task Platform - 智能任务协作平台

## 项目简介

AI Task Platform 是一个基于 AI 的智能任务管理系统，专为信息系统分析与设计课程项目打造。系统集成了任务管理、项目协作、AI智能分解等核心功能，采用现代化的技术栈实现。

## 技术栈

### 前端
- **React 18** - 现代化UI框架
- **TypeScript** - 类型安全的JavaScript
- **Vite** - 极速构建工具
- **TailwindCSS** - 原子化CSS框架
- **React Router v6** - 客户端路由
- **Axios** - HTTP客户端
- **Zustand** - 轻量级状态管理
- **React Query** - 服务端状态管理

### 后端
- **Node.js** + **Express** - 服务端框架
- **TypeScript** - 类型安全
- **Prisma ORM** - 现代化数据库ORM
- **SQLite** - 开发环境数据库
- **PostgreSQL** - 生产环境数据库
- **Redis** - 缓存与会话存储
- **Socket.io** - 实时通信
- **JWT** - 身份认证

### AI服务
- **模拟AI服务** - 无需OpenAI API Key即可使用
- 智能任务分解
- 优先级推荐
- 任务分配建议
- 风险分析

### 部署
- **Docker** - 容器化部署
- **Docker Compose** - 多服务编排
- **Nginx** - 反向代理与静态文件服务

## 项目结构

```
ai-task-platform/
├── frontend/                 # 前端项目
│   ├── src/
│   │   ├── components/      # 组件
│   │   ├── pages/           # 页面
│   │   ├── lib/             # 工具库
│   │   └── App.tsx          # 应用入口
│   ├── Dockerfile           # 前端Docker配置
│   ├── nginx.conf           # Nginx配置
│   └── package.json
├── backend/                  # 后端项目
│   ├── src/
│   │   ├── routes/          # API路由
│   │   ├── services/        # 业务逻辑
│   │   ├── middleware/      # 中间件
│   │   ├── utils/           # 工具函数
│   │   └── index.ts         # 服务入口
│   ├── prisma/              # 数据库模型
│   ├── Dockerfile           # 后端Docker配置
│   └── package.json
├── docker-compose.prod.yml   # 生产环境配置
├── deploy.sh                # Linux/Mac部署脚本
├── deploy.ps1               # Windows部署脚本
└── README.md
```

## 快速开始

### 开发环境

1. **克隆项目**
```bash
git clone <repository-url>
cd ai-task-platform
```

2. **安装依赖**
```bash
# Windows
.\deploy.ps1 dev

# Linux/Mac
./deploy.sh dev
```

3. **启动服务**
```bash
# 终端1 - 启动后端
cd backend
npm run dev

# 终端2 - 启动前端
cd frontend
npm run dev
```

4. **访问应用**
- 前端: http://localhost:5174
- 后端API: http://localhost:3001/api
- 健康检查: http://localhost:3001/health

### 生产环境（Docker部署）

1. **安装Docker和Docker Compose**

2. **部署应用**
```bash
# Windows
.\deploy.ps1 prod

# Linux/Mac
./deploy.sh prod
```

3. **访问应用**
- 前端: http://localhost
- 后端API: http://localhost:3001/api

## 功能特性

### 用户管理
- 用户注册与登录
- JWT身份认证
- 个人资料管理

### 项目管理
- 创建与管理项目
- 项目成员管理
- 项目进度跟踪

### 任务管理
- 任务的CRUD操作
- 任务状态流转（待办/进行中/已完成）
- 任务优先级设置
- 任务分配与协作
- 截止日期管理

### AI智能助手
- **智能任务分解**: 输入任务描述，AI自动分解为子任务
- **优先级推荐**: AI分析任务重要性并推荐优先级
- **任务分配建议**: 根据团队成员技能推荐最佳分配
- **风险分析**: 识别潜在风险并提供应对建议

### 实时协作
- 任务评论与讨论
- 实时通知
- 活动日志

## API文档

### 认证相关
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息

### 用户管理
- `GET /api/users` - 获取用户列表
- `GET /api/users/:id` - 获取用户详情
- `PUT /api/users/:id` - 更新用户信息

### 项目管理
- `GET /api/projects` - 获取项目列表
- `POST /api/projects` - 创建项目
- `GET /api/projects/:id` - 获取项目详情
- `PUT /api/projects/:id` - 更新项目
- `DELETE /api/projects/:id` - 删除项目

### 任务管理
- `GET /api/tasks` - 获取任务列表
- `POST /api/tasks` - 创建任务
- `GET /api/tasks/:id` - 获取任务详情
- `PUT /api/tasks/:id` - 更新任务
- `DELETE /api/tasks/:id` - 删除任务

### AI服务
- `POST /api/ai/breakdown` - AI任务分解
- `POST /api/ai/priority` - 优先级推荐
- `POST /api/ai/assign` - 任务分配建议
- `POST /api/ai/risk` - 风险分析

### 其他
- `GET /health` - 健康检查
- `GET /api/dashboard/stats` - 仪表盘统计

## 环境变量

### 后端 (.env)
```env
# 数据库配置
DATABASE_URL="file:./dev.db"

# Redis配置
REDIS_URL=""

# JWT配置
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="7d"

# OpenAI配置（可选）
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-3.5-turbo"

# 服务器配置
PORT=3001
NODE_ENV="development"
FRONTEND_URL="http://localhost:5174"
```

### 前端 (.env)
```env
VITE_API_URL=http://localhost:3001/api
```

## 部署到云服务器

### 阿里云/腾讯云部署

1. **购买云服务器**（推荐2核4G配置）

2. **安装Docker**
```bash
curl -fsSL https://get.docker.com | sh
sudo systemctl enable docker
sudo systemctl start docker
```

3. **安装Docker Compose**
```bash
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

4. **部署应用**
```bash
git clone <repository-url>
cd ai-task-platform
./deploy.sh prod
```

5. **配置域名和HTTPS**（可选）
使用Nginx或Traefik配置SSL证书

## 面试要点

### 项目亮点
1. **完整的全栈架构** - 前后端分离，RESTful API设计
2. **AI集成** - 智能任务分解，提升工作效率
3. **现代化技术栈** - React 18 + TypeScript + Prisma
4. **容器化部署** - Docker + Docker Compose
5. **实时协作** - Socket.io实现实时通信

### 技术难点
1. **AI服务设计** - 模拟AI服务实现，无需外部API
2. **权限控制** - JWT认证 + 中间件权限验证
3. **数据库设计** - 多表关联，复杂查询优化
4. **跨域处理** - CORS配置与代理设置

### 可扩展性
1. 支持接入真实OpenAI API
2. 可扩展为微服务架构
3. 支持多租户（SaaS模式）
4. 移动端适配（React Native）

## 演示账号

- 邮箱: demo@example.com
- 密码: 123456

## 开发团队

- 项目负责人: [Your Name]
- 开发周期: 2周
- 技术栈: React + Node.js + TypeScript

## 许可证

MIT License

## 联系方式

如有问题，请提交 Issue 或联系项目维护者。
