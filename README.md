# 个人全栈项目作品集

> 一个包含多个实战项目的本地工作区，涵盖微信小程序、NestJS 后端、Next.js 前端、AI 任务平台与 RAG 知识库问答系统。

---

## 重点项目：惠州轻食探店小程序

### 项目简介

面向惠州本地用户的轻食餐厅探索小程序。用户可浏览真实轻食店铺、查看健康标签与热量信息、记录每日热量摄入、发布食记、收藏店铺、参与每日打卡，并通过绿叶积分与成就勋章系统获得激励。

### 技术栈

| 层级 | 技术 |
|------|------|
| 小程序端 | uni-app + Vue3 + TypeScript + Pinia + uView Plus |
| 后端 API | NestJS + TypeScript |
| 数据库 | PostgreSQL + Prisma ORM |
| 缓存 / 队列 | Redis + BullMQ |
| 对象存储 | MinIO |
| AI 能力 | Alibaba Cloud DashScope（qwen3.7-plus） |
| 容器化 | Docker + Docker Compose |

### 核心功能

- 微信登录与用户信息同步
- 餐厅列表、搜索、筛选与健康标签体系
- 餐厅详情、食记浏览、收藏与评分
- 每日打卡、连续打卡统计
- 绿叶积分获取与消耗
- 成就勋章系统 + 全场景解锁弹窗
- 成就排行榜（成就榜 / 积分榜）
- 积分商城与兑换记录
- 积分任务中心
- 成就分享卡片（海报生成 + 微信转发）

### 项目结构

```
.
├── mini-app/          # 微信小程序源码
├── server/            # NestJS 后端服务
├── docs/              # 项目文档与种子数据
├── Troubleshooting.md # 问题排查记录
└── README.md          # 本文件
```

### 快速启动

1. 启动基础设施
   ```powershell
   cd server
   docker compose up -d
   ```

2. 安装并启动后端
   ```powershell
   cd server
   npm install
   npm run start:dev
   ```

3. 安装并启动小程序开发服务
   ```powershell
   cd mini-app
   npm install
   npm run dev:mp-weixin
   ```

4. 使用微信开发者工具导入 `mini-app/dist/dev/mp-weixin`

### 环境变量

- `server/.env`：数据库、Redis、MinIO、DashScope API Key
- `mini-app/.env.development`：开发环境 API 地址与 MinIO 公网地址

参考示例文件：
- `mini-app/.env.example`

---

## 其他项目

### AI 任务执行平台（ai-task-platform）

基于 NestJS + Next.js + BullMQ 的 AI 代码生成与任务执行平台，支持项目创建、AI 代码生成、工作流编排、部署通知等。

### RAG 知识库问答系统（RAG）

基于 Python FastAPI + Vue3 的智能问答系统，支持文档上传、知识库管理、对话历史与大模型流式回答。

---

## 说明

- 本仓库为个人学习与项目实践集合
- 各子项目可独立运行
- 默认不包含真实环境变量与密钥
