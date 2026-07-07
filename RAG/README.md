# 企业级RAG系统

基于检索增强生成（Retrieval-Augmented Generation）技术的智能知识问答系统。

## 系统架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端层 (Frontend)                         │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Vue 3 + TypeScript + Element Plus + Pinia              │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BFF层 (Spring Boot)                          │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  API网关 / 认证转发 / 负载均衡                            │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                   服务层 (FastAPI Backend)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │  用户服务    │  │  RAG核心    │  │  知识库服务              │ │
│  │  认证授权    │  │  检索生成    │  │  文档处理                │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐    ┌────────────────┐    ┌─────────────────┐
│   MySQL      │    │  ChromaDB      │    │   Redis         │
│  (主数据库)   │    │  (向量数据库)   │    │  (缓存/会话)     │
└──────────────┘    └────────────────┘    └─────────────────┘
```

## 技术栈

### 后端 (Backend)
- **框架**: FastAPI (Python 3.11+)
- **数据库**: MySQL 8.0+ (主数据库)
- **向量数据库**: ChromaDB
- **缓存**: Redis
- **ORM**: SQLAlchemy 2.0 (异步)
- **AI/LLM**: LangChain + OpenAI API
- **文档处理**: PyPDF, python-docx
- **认证**: JWT (python-jose)

### 前端 (Frontend)
- **框架**: Vue 3 + TypeScript
- **UI组件库**: Element Plus
- **状态管理**: Pinia
- **路由**: Vue Router 4
- **HTTP客户端**: Axios
- **构建工具**: Vite
- **Markdown渲染**: marked + highlight.js

### BFF层 (可选)
- **框架**: Spring Boot 3.x
- **作用**: API网关、认证转发、负载均衡

## 功能特性

### 用户功能
- [x] 用户注册/登录/登出
- [x] JWT认证与授权
- [x] 角色权限管理（RBAC）
- [x] 个人中心

### 知识库管理
- [x] 创建/编辑/删除知识库
- [x] 知识库权限控制（公开/私有）
- [x] 文档上传（PDF, DOCX, TXT, MD）
- [x] 文档自动解析和分块
- [x] 向量化和索引

### 智能问答
- [x] 基于知识库的问答
- [x] 流式回答输出
- [x] 多轮对话支持
- [x] 引用来源展示
- [x] 会话历史管理

### 系统管理
- [x] 系统状态监控
- [x] 使用统计
- [x] LLM提供商配置
- [x] 检索器参数配置
- [x] 审计日志

## 快速开始

### 1. 环境要求

- Python 3.11+
- Node.js 18+
- MySQL 8.0+
- Redis 6.0+

### 2. 数据库配置 (Navicat Premium 17)

1. 打开 Navicat Premium 17
2. 连接到本地 MySQL 服务器
3. 创建数据库 `rag_system`
4. 执行 `database/init.sql` 脚本初始化表结构和默认数据

```sql
-- 在Navicat中执行
source database/init.sql
```

### 3. 后端配置

```bash
cd backend

# 创建虚拟环境
python -m venv venv

# 激活虚拟环境
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，配置数据库连接等信息
```

编辑 `.env` 文件，配置你的数据库连接：

```env
# 数据库配置 - 根据你的Navicat配置修改
DATABASE_URL=mysql+aiomysql://root:你的密码@localhost:3306/rag_system

# OpenAI API配置
OPENAI_API_KEY=your-openai-api-key

# JWT密钥
JWT_SECRET_KEY=your-secret-key
```

启动后端服务：

```bash
# 开发模式
python -m app.main

# 或使用uvicorn
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4. 前端配置

```bash
cd frontend

# 安装依赖
npm install

# 开发模式
npm run dev

# 构建生产版本
npm run build
```

### 5. 访问系统

- 前端: http://localhost:3000
- 后端API: http://localhost:8000
- API文档: http://localhost:8000/docs

默认管理员账号：
- 用户名: `admin`
- 密码: `admin123`

## 项目结构

```
RAG/
├── backend/                    # FastAPI后端
│   ├── app/
│   │   ├── api/               # API路由
│   │   │   ├── v1/            # API版本1
│   │   │   │   ├── auth.py    # 认证接口
│   │   │   │   ├── users.py   # 用户管理
│   │   │   │   ├── knowledge_bases.py
│   │   │   │   ├── documents.py
│   │   │   │   ├── chat.py
│   │   │   │   └── system.py
│   │   │   └── deps.py        # 依赖注入
│   │   ├── core/              # 核心模块
│   │   │   ├── config.py      # 配置管理
│   │   │   ├── database.py    # 数据库连接
│   │   │   ├── security.py    # 安全工具
│   │   │   ├── logging.py     # 日志配置
│   │   │   └── exceptions.py  # 异常处理
│   │   ├── models/            # 数据模型
│   │   ├── schemas/           # Pydantic模型
│   │   ├── repositories/      # 数据访问层
│   │   ├── services/          # 业务逻辑层
│   │   └── main.py            # 应用入口
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/                   # Vue3前端
│   ├── src/
│   │   ├── api/               # API接口
│   │   ├── components/        # 公共组件
│   │   ├── layouts/           # 布局组件
│   │   ├── router/            # 路由配置
│   │   ├── stores/            # Pinia状态管理
│   │   ├── styles/            # 全局样式
│   │   ├── types/             # TypeScript类型
│   │   ├── utils/             # 工具函数
│   │   ├── views/             # 页面视图
│   │   ├── App.vue
│   │   └── main.ts
│   ├── package.json
│   └── vite.config.ts
│
├── database/                   # 数据库脚本
│   └── init.sql               # 初始化脚本
│
└── README.md
```

## API文档

启动后端服务后，访问：
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## 核心API列表

### 认证
- `POST /api/v1/auth/login` - 登录
- `POST /api/v1/auth/refresh` - 刷新令牌
- `GET /api/v1/auth/me` - 获取当前用户

### 知识库
- `GET /api/v1/knowledge-bases` - 列表
- `POST /api/v1/knowledge-bases` - 创建
- `GET /api/v1/knowledge-bases/{id}` - 详情
- `PUT /api/v1/knowledge-bases/{id}` - 更新
- `DELETE /api/v1/knowledge-bases/{id}` - 删除
- `POST /api/v1/knowledge-bases/{id}/search` - 搜索

### 文档
- `GET /api/v1/documents` - 列表
- `POST /api/v1/documents/upload` - 上传
- `DELETE /api/v1/documents/{id}` - 删除

### 聊天
- `GET /api/v1/chat/sessions` - 会话列表
- `POST /api/v1/chat/sessions` - 创建会话
- `POST /api/v1/chat/ask` - 提问
- `POST /api/v1/chat/ask/stream` - 流式提问

## 如何让我连接你的数据库

要使用Navicat Premium 17连接数据库并让我协助：

1. **在Navicat中创建数据库连接**：
   - 主机: `localhost`
   - 端口: `3306` (默认)
   - 用户名: `root` (或你的用户名)
   - 密码: 你的MySQL密码

2. **执行初始化脚本**：
   - 在Navicat中打开 `database/init.sql`
   - 运行脚本创建表和默认数据

3. **配置后端连接**：
   - 复制 `backend/.env.example` 为 `backend/.env`
   - 修改 `DATABASE_URL` 为你Navicat中的连接信息

4. **告诉我你的配置**：
   如果你遇到连接问题，告诉我：
   - Navicat中的连接配置截图
   - 错误信息
   - 我可以帮你调试和修复

## 开发计划

- [x] 基础架构搭建
- [x] 用户认证系统
- [x] 知识库管理
- [x] 文档上传处理
- [x] RAG核心功能
- [x] 聊天会话
- [x] 前端界面
- [ ] Spring Boot BFF层
- [ ] 高级检索功能（重排序）
- [ ] 多模态支持
- [ ] 性能优化

## 许可证

MIT License

## 联系方式

如有问题或建议，欢迎提交Issue。
