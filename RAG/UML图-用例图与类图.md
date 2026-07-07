# RAG系统 UML图设计

---

## 一、用例图（Use Case Diagram）

### 1.1 图形（Mermaid）

```mermaid
graph LR
    %% 参与者定义
    Actor(["👤 用户<br/>User"])
    ActorAdmin(["🔧 管理员<br/>Admin"])

    %% 系统边界
    subgraph RAG智能问答系统
        direction TB

        %% 用例：用户认证模块
        subgraph 认证模块["🔐 用户认证"]
            UC1[用户登录]
            UC2[Token刷新]
            UC3[获取用户信息]
        end

        %% 用例：智能问答模块
        subgraph 问答模块["💬 智能问答"]
            UC4[发起流式问答]
            UC5[选择知识库]
            UC6[查看历史会话]
            UC7[删除历史会话]
            UC8[新建会话]
        end

        %% 用例：知识库管理模块
        subgraph 知识库模块["📚 知识库管理"]
            UC9[创建知识库]
            UC10[查看知识库列表]
            UC11[上传文档]
            UC12[查看文档列表]
            UC13[删除文档]
        end
    end

    %% 用户关联用例
    Actor --> UC1
    Actor --> UC4
    Actor --> UC5
    Actor --> UC6
    Actor --> UC7
    Actor --> UC8
    Actor --> UC9
    Actor --> UC10
    Actor --> UC11
    Actor --> UC12
    Actor --> UC13

    %% 管理员关联用例
    ActorAdmin --> UC1
    ActorAdmin --> UC10
    ActorAdmin --> UC12

    %% 包含关系 <<include>>
    UC4 -.->|<<include>>| UC8
    UC4 -.->|<<include>>| UC5
    UC11 -.->|<<include>>| UC9
    UC12 -.->|<<include>>| UC10

    %% 扩展关系 <<extend>>
    UC7 -.->|<<extend>>| UC6
    UC13 -.->|<<extend>>| UC12

    %% 关联关系说明
    style UC1 fill:#e1f5fe
    style UC4 fill:#e8f5e9
    style UC9 fill:#fff3e0
```

### 1.2 用例说明

| 用例编号 | 用例名称 | 参与者 | 说明 |
|---------|---------|--------|------|
| UC1 | 用户登录 | 用户、管理员 | 输入用户名密码，获取JWT Token |
| UC2 | Token刷新 | 用户 | access_token过期时自动刷新 |
| UC3 | 获取用户信息 | 用户 | 获取当前登录用户的基本信息 |
| UC4 | 发起流式问答 | 用户 | 核心功能：输入问题，获取AI流式回答 |
| UC5 | 选择知识库 | 用户 | 在提问前选择关联的知识库（可选） |
| UC6 | 查看历史会话 | 用户 | 浏览历史聊天记录 |
| UC7 | 删除历史会话 | 用户 | 删除不需要的历史会话记录 |
| UC8 | 新建会话 | 用户 | 创建新的聊天会话 |
| UC9 | 创建知识库 | 用户 | 建立新的知识库容器 |
| UC10 | 查看知识库列表 | 用户、管理员 | 浏览所有可访问的知识库 |
| UC11 | 上传文档 | 用户 | 向指定知识库上传文档文件 |
| UC12 | 查看文档列表 | 用户、管理员 | 查看某知识库下的所有文档 |
| UC13 | 删除文档 | 用户 | 删除已上传的文档 |

### 1.3 关系说明

- **关联关系（Association）**：参与者与用例之间的直线，表示参与者使用该用例
- **包含关系（<<include>>）**：
  - `发起流式问答` 必须 `新建会话`（如果没有现有会话）
  - `发起流式问答` 可选择 `选择知识库`
  - `上传文档` 必须基于某个 `知识库`
  - `查看文档列表` 必须基于某个 `知识库`
- **扩展关系（<<extend>>）**：
  - `删除历史会话` 扩展自 `查看历史会话`（在查看时可选删除）
  - `删除文档` 扩展自 `查看文档列表`（在查看时可选删除）

---

## 二、类图（Class Diagram）

### 2.1 图形（Mermaid）

```mermaid
classDiagram
    %% 方向设置
    direction TB

    %% ==================== 用户类 ====================
    class User {
        +Integer id
        +String username
        +String password_hash
        +String role
        +DateTime created_at
        +DateTime updated_at
        +DateTime last_login
        +login() Boolean
        +verify_password() Boolean
    }

    %% ==================== 知识库类 ====================
    class KnowledgeBase {
        +Integer id
        +String name
        +String description
        +Integer owner_id
        +String status
        +Integer document_count
        +DateTime created_at
        +DateTime updated_at
        +create() KnowledgeBase
        +add_document() void
        +remove_document() void
    }

    %% ==================== 文档类 ====================
    class Document {
        +Integer id
        +String filename
        +String original_filename
        +String file_path
        +String file_type
        +Integer file_size
        +Integer knowledge_base_id
        +String status
        +Integer chunk_count
        +DateTime created_at
        +DateTime updated_at
        +upload() Document
        +delete() void
        +parse_content() String
    }

    %% ==================== 聊天会话类 ====================
    class ChatSession {
        +Integer id
        +String title
        +Integer user_id
        +Integer knowledge_base_id
        +String model_name
        +DateTime created_at
        +DateTime updated_at
        +create() ChatSession
        +add_message() void
        +get_messages() List~ChatMessage~
        +rename() void
        +delete() void
    }

    %% ==================== 聊天消息类 ====================
    class ChatMessage {
        +Integer id
        +Integer session_id
        +String role
        +String content
        +List sources
        +DateTime created_at
        +save() void
    }

    %% ==================== 前端Store类 ====================
    class ChatStore {
        +List sessions
        +Integer currentSessionId
        +List messages
        +Boolean loading
        +sendMessage() void
        +createSession() void
        +selectSession() void
        +deleteSession() void
        +renameSession() void
    }

    class UserStore {
        +Object userInfo
        +String token
        +Boolean isLoggedIn
        +login() void
        +logout() void
        +getUserInfo() void
    }

    class KBStore {
        +List knowledgeBases
        +Integer currentKBId
        +fetchKnowledgeBases() void
        +createKnowledgeBase() void
    }

    %% ==================== 前端组件类 ====================
    class ChatView {
        +String inputMessage
        +Object selectedKnowledgeBase
        +sendMessage() void
        +handleStreamResponse() void
        +scrollToBottom() void
    }

    class KnowledgeBaseView {
        +List knowledgeBases
        +createKnowledgeBase() void
        +uploadDocument() void
        +handleFileUpload() void
    }

    class DocumentView {
        +List documents
        +Integer kbId
        +fetchDocuments() void
        +deleteDocument() void
    }

    %% ==================== 关系定义 ====================

    %% 后端模型关系
    User "1" --> "*" KnowledgeBase : 拥有/创建 >
    User "1" --> "*" ChatSession : 拥有 >
    KnowledgeBase "1" --> "*" Document : 包含 >
    KnowledgeBase "1" --> "*" ChatSession : 被关联 >
    ChatSession "1" --> "*" ChatMessage : 包含 >

    %% 前端Store与后端模型关系
    UserStore ..> User : 管理状态
    ChatStore ..> ChatSession : 管理状态
    ChatStore ..> ChatMessage : 管理状态
    KBStore ..> KnowledgeBase : 管理状态
    KBStore ..> Document : 管理状态

    %% 前端组件与Store关系
    ChatView ..> ChatStore : 使用
    ChatView ..> UserStore : 使用
    KnowledgeBaseView ..> KBStore : 使用
    KnowledgeBaseView ..> UserStore : 使用
    DocumentView ..> KBStore : 使用

    %% 样式设置
    style User fill:#e3f2fd,stroke:#1565c0
    style KnowledgeBase fill:#e8f5e9,stroke:#2e7d32
    style Document fill:#fff3e0,stroke:#ef6c00
    style ChatSession fill:#fce4ec,stroke:#c2185b
    style ChatMessage fill:#fce4ec,stroke:#c2185b
    style ChatStore fill:#f3e5f5,stroke:#6a1b9a
    style UserStore fill:#f3e5f5,stroke:#6a1b9a
    style KBStore fill:#f3e5f5,stroke:#6a1b9a
```

### 2.2 类说明

#### 后端核心模型类

| 类名 | 职责 | 关键属性 |
|------|------|---------|
| **User** | 用户实体，管理认证信息 | id, username, password_hash, role |
| **KnowledgeBase** | 知识库实体，文档容器 | id, name, description, owner_id, document_count |
| **Document** | 文档实体，存储上传文件信息 | id, filename, file_path, file_type, file_size, status |
| **ChatSession** | 聊天会话，管理对话上下文 | id, title, user_id, knowledge_base_id, created_at |
| **ChatMessage** | 聊天消息，单条对话记录 | id, session_id, role, content, sources |

#### 前端核心类

| 类名 | 职责 | 关键属性 |
|------|------|---------|
| **ChatStore** | 管理聊天状态（Pinia） | sessions, currentSessionId, messages, loading |
| **UserStore** | 管理用户认证状态 | userInfo, token, isLoggedIn |
| **KBStore** | 管理知识库状态 | knowledgeBases, currentKBId |
| **ChatView** | 聊天界面组件 | inputMessage, selectedKnowledgeBase |
| **KnowledgeBaseView** | 知识库管理界面 | knowledgeBases |
| **DocumentView** | 文档管理界面 | documents, kbId |

### 2.3 类间关系说明

| 关系类型 | 涉及类 | 说明 |
|---------|--------|------|
| **一对多（1:N）** | User → KnowledgeBase | 一个用户可以创建多个知识库 |
| **一对多（1:N）** | User → ChatSession | 一个用户可以拥有多个聊天会话 |
| **一对多（1:N）** | KnowledgeBase → Document | 一个知识库可以包含多个文档 |
| **一对多（1:N）** | KnowledgeBase → ChatSession | 一个知识库可被多个会话关联 |
| **一对多（1:N）** | ChatSession → ChatMessage | 一个会话包含多条消息 |
| **依赖（Dependency）** | ChatView → ChatStore | 组件依赖Store获取状态 |
| **依赖（Dependency）** | ChatStore → ChatSession | Store依赖模型定义数据结构 |

---

## 三、图示效果预览

> 以上Mermaid代码可在以下工具中渲染为图形：
> - VS Code + Markdown Preview Mermaid Support插件
> - Typora（开启Mermaid支持）
> - GitHub/GitLab Markdown预览
> - Mermaid Live Editor（https://mermaid.live）

---

## 四、设计说明

### 4.1 用例图设计思路

1. **明确系统边界**：以"RAG智能问答系统"为边界，框住所有系统功能
2. **识别参与者**：
   - 普通用户：使用核心问答功能
   - 管理员：拥有更广泛的查看权限
3. **功能模块化**：将用例按功能域分组（认证、问答、知识库）
4. **关系清晰**：使用`<<include>>`表示必须依赖，`<<extend>>`表示可选扩展

### 4.2 类图设计思路

1. **选取关键类**：从后端模型（5个）和前端核心（6个）中选取最具代表性的类
2. **体现关系**：重点展示一对多关联关系（用户-知识库-文档的层级结构）
3. **分层表达**：后端模型类负责数据持久化，前端Store类负责状态管理，组件类负责UI呈现
4. **省略细节**：为保持图的可读性，省略了部分工具类和服务类（如API请求封装、工具函数等）