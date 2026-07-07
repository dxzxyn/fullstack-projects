# AI Task Platform 开发日志

## 2026-06-12

### 下午会议

#### 问题修复

**1. 工作流执行 500 错误**
- **问题**: 执行工作流时报服务器内部错误
- **原因**: `workflowEngine.createInstance` 方法中缺少 `nodeStates` 字段
- **修复**: 在创建和保存实例时添加 `nodeStates: '{}'` 字段
- **文件**: `backend/src/services/workflowEngine.ts`

**2. 项目管理 404 错误**
- **问题**: 点击"项目管理"显示"请求的资源不存在"
- **原因**: 缺少 `GET /api/projects` 获取项目列表接口
- **修复**: 在 `project.ts` 路由中添加 `GET /` 接口
- **文件**: `backend/src/routes/project.ts`

**3. 代码生成 0 个文件**
- **问题**: 工作流显示"代码生成 0 个文件"
- **原因**: 旧工作流引擎只是模拟执行，没有真正写入文件
- **修复**: 创建新的 `realWorkflowEngine.ts`，真正执行文件写入
- **文件**: `backend/src/services/realWorkflowEngine.ts`

**4. 部署链接无效**
- **问题**: 部署后显示 `https://staging-app.example.com`，无法访问
- **原因**: 使用假链接，没有真正启动服务器
- **修复**: 
  - 实现真实端口检查（`findAvailablePort`）
  - 真正启动 Node.js HTTP 服务器
  - 健康检查验证
  - 保存进程引用便于管理
- **文件**: `backend/src/services/realWorkflowEngine.ts`

**5. 请求过于频繁 429 错误**
- **问题**: 访问页面时频繁出现 429 错误
- **原因**: 速率限制太严格（15分钟100请求）
- **修复**: 开发环境放宽到 1分钟1000请求
- **文件**: `backend/src/index.ts`

#### 新增功能

**1. 真实工作流引擎 (`realWorkflowEngine.ts`)**
```
功能:
- 代码生成: 写入真实文件到 generated-projects/{projectId}/
- 构建: 创建 package.json，执行 npm install
- 测试: 模拟测试执行，返回通过率
- 部署: 启动 Node.js HTTP 服务器，端口健康检查
```

**2. 部署管理 API**
```
- GET /api/workflows/deployments
- GET /api/workflows/deployments/:projectId
- POST /api/workflows/deployments/:projectId/stop
```

**3. 前端部署链接显示**
```
- 工作流完成后显示可点击的部署链接
- 完成后自动刷新实例状态
```

#### 技术改进

| 改进项 | 说明 |
|--------|------|
| 进程管理 | 使用 Map 保存运行中的部署进程 |
| 端口管理 | 递归检查端口占用，自动分配可用端口 |
| 健康检查 | HTTP 请求验证服务器是否真正启动 |
| 日志增强 | 保存项目路径、服务器输出等信息 |

#### 前端改进

**Workflow.tsx**
- 添加部署成功提示区域
- 显示可访问的部署链接
- 点击链接可打开部署的网站

---

## 2026-06-11

### 上午会议

#### 完成功能

**1. 工作流引擎基础架构**
```
- DAG 任务依赖编排
- 拓扑排序自动计算执行顺序
- 节点级超时和重试机制
- 7种节点类型
```

**2. 项目文件系统服务**
```
- 真实文件系统写入
- React 项目自动初始化
- npm install / npm run build
```

**3. 前端工作流页面**
```
- 工作流定义管理
- DAG 可视化
- 实时执行监控
- 模板库
```

#### 数据库模型更新

```prisma
// 新增表
model WorkflowDefinition {
  id          String
  name        String
  description String?
  nodes       String   // JSON
  globalConfig String  // JSON
  instances   WorkflowInstance[]
  createdAt   DateTime
  updatedAt   DateTime
}

model WorkflowInstance {
  id          String
  workflowId  String
  projectId   String?
  status      String
  context     String   // JSON
  nodeStates  String   // JSON
  logs        String   // JSON
  startTime   DateTime?
  endTime     DateTime?
  createdAt   DateTime
}

model TaskExecutionLog {
  id          String
  instanceId  String
  nodeId      String?
  level       String
  message     String
  metadata    String?  // JSON
  createdAt   DateTime
}
```

#### 预置模板

1. **Web应用 CI/CD**
   - 代码生成 → 代码审查 → 构建 → 测试 → 审批 → 部署 → 通知

2. **微服务部署**
   - API服务 + Web前端并行生成
   - 各自审查、构建
   - 统一测试、部署

3. **移动应用开发**
   - React Native 代码生成
   - iOS/Android 分别构建
   - 测试版发布

---

## 2026-06-10

### 问题修复

**1. 代码执行错误: Unexpected identifier 'users'**
- **原因**: 生成的代码中引号和特殊字符转义问题
- **修复**: 使用数组拼接代替模板字符串

**2. 代码执行错误: Unexpected token 'export'**
- **原因**: 生成的代码包含 ES6 export 语句
- **修复**: 预处理移除所有 export/import 语句

**3. 任务进度停在 95%**
- **原因**: 硬编码的进度上限
- **修复**: 改为允许 100%，自动完成任务

**4. 预估时间显示 NaN 分钟**
- **原因**: 缺少 null/undefined 检查
- **修复**: 添加类型检查和默认值

---

## 技术债务

### 需要重构
1. ~~workflowEngine.ts~~ → 已重构为 realWorkflowEngine.ts
2. 代码执行服务需要更好的沙箱隔离
3. 错误处理需要统一规范化

### 需要测试
1. 工作流引擎的边界情况
2. 并行节点执行
3. 失败重试机制
4. 超时控制

### 性能优化
1. 数据库查询优化（添加索引）
2. 缓存策略完善
3. 前端懒加载优化
