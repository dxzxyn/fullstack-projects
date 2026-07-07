-- RAG系统数据库初始化脚本
-- 适用于MySQL 8.0+
-- 使用Navicat Premium 17执行此脚本

-- 创建数据库
CREATE DATABASE IF NOT EXISTS rag_system 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE rag_system;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    avatar_url VARCHAR(255),
    status ENUM('active', 'inactive', 'suspended', 'pending') DEFAULT 'active',
    is_superuser BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    last_login TIMESTAMP NULL,
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 角色表
CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 权限表
CREATE TABLE IF NOT EXISTS permissions (
    id VARCHAR(36) PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    resource_type VARCHAR(50),
    action VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_resource_type (resource_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户-角色关联表
CREATE TABLE IF NOT EXISTS user_roles (
    user_id VARCHAR(36) NOT NULL,
    role_id VARCHAR(36) NOT NULL,
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 角色-权限关联表
CREATE TABLE IF NOT EXISTS role_permissions (
    role_id VARCHAR(36) NOT NULL,
    permission_id VARCHAR(36) NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 用户会话表
CREATE TABLE IF NOT EXISTS user_sessions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    token_jti VARCHAR(255) UNIQUE,
    refresh_token_jti VARCHAR(255) UNIQUE,
    ip_address VARCHAR(45),
    user_agent TEXT,
    device_info VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    revoked_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_token_jti (token_jti)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 知识库表
CREATE TABLE IF NOT EXISTS knowledge_bases (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    owner_id VARCHAR(36) NOT NULL,
    embedding_model VARCHAR(100) DEFAULT 'text-embedding-3-small',
    chunk_size INT DEFAULT 1000,
    chunk_overlap INT DEFAULT 200,
    status ENUM('active', 'inactive', 'maintenance') DEFAULT 'active',
    is_public BOOLEAN DEFAULT FALSE,
    document_count INT DEFAULT 0,
    total_chunks INT DEFAULT 0,
    total_tokens INT DEFAULT 0,
    tags JSON,
    category VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (owner_id) REFERENCES users(id),
    INDEX idx_owner_id (owner_id),
    INDEX idx_status (status),
    INDEX idx_is_public (is_public)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 文档表
CREATE TABLE IF NOT EXISTS documents (
    id VARCHAR(36) PRIMARY KEY,
    knowledge_base_id VARCHAR(36) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_size INT NOT NULL,
    file_type ENUM('pdf', 'docx', 'txt', 'md', 'html') NOT NULL,
    mime_type VARCHAR(100),
    title VARCHAR(500),
    content_summary TEXT,
    status ENUM('pending', 'processing', 'completed', 'failed', 'deleted') DEFAULT 'pending',
    processing_error TEXT,
    chunk_count INT DEFAULT 0,
    total_tokens INT DEFAULT 0,
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL,
    FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE,
    INDEX idx_knowledge_base_id (knowledge_base_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 文档块表
CREATE TABLE IF NOT EXISTS document_chunks (
    id VARCHAR(36) PRIMARY KEY,
    document_id VARCHAR(36) NOT NULL,
    content TEXT NOT NULL,
    chunk_index INT NOT NULL,
    vector_id VARCHAR(100) UNIQUE,
    page_number INT,
    section_title VARCHAR(500),
    metadata JSON,
    token_count INT,
    char_count INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
    INDEX idx_document_id (document_id),
    INDEX idx_vector_id (vector_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天会话表
CREATE TABLE IF NOT EXISTS chat_sessions (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    knowledge_base_id VARCHAR(36),
    title VARCHAR(500),
    description TEXT,
    model_name VARCHAR(100) DEFAULT 'gpt-4-turbo-preview',
    temperature FLOAT DEFAULT 0.7,
    max_tokens INT DEFAULT 4096,
    message_count INT DEFAULT 0,
    total_tokens_used INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id),
    INDEX idx_user_id (user_id),
    INDEX idx_knowledge_base_id (knowledge_base_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天消息表
CREATE TABLE IF NOT EXISTS chat_messages (
    id VARCHAR(36) PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL,
    role ENUM('user', 'assistant', 'system') NOT NULL,
    content TEXT NOT NULL,
    status ENUM('pending', 'streaming', 'completed', 'failed') DEFAULT 'completed',
    prompt_tokens INT DEFAULT 0,
    completion_tokens INT DEFAULT 0,
    total_tokens INT DEFAULT 0,
    response_time_ms INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
    INDEX idx_session_id (session_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 检索结果表
CREATE TABLE IF NOT EXISTS retrieval_results (
    id VARCHAR(36) PRIMARY KEY,
    message_id VARCHAR(36) NOT NULL,
    document_id VARCHAR(36),
    chunk_id VARCHAR(36),
    content TEXT NOT NULL,
    score FLOAT NOT NULL,
    rank INT NOT NULL,
    document_title VARCHAR(500),
    chunk_index INT,
    page_number INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
    INDEX idx_message_id (message_id),
    INDEX idx_document_id (document_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 系统设置表
CREATE TABLE IF NOT EXISTS system_settings (
    id VARCHAR(36) PRIMARY KEY,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT,
    value_type VARCHAR(20) DEFAULT 'string',
    category ENUM('general', 'llm', 'retrieval', 'security', 'notification') DEFAULT 'general',
    description TEXT,
    is_editable BOOLEAN DEFAULT TRUE,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 审计日志表
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36),
    username VARCHAR(50),
    action ENUM('create', 'read', 'update', 'delete', 'login', 'logout', 'upload', 'download') NOT NULL,
    resource_type VARCHAR(50),
    resource_id VARCHAR(36),
    description TEXT,
    old_values JSON,
    new_values JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    request_path VARCHAR(500),
    request_method VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_id (user_id),
    INDEX idx_action (action),
    INDEX idx_resource_type (resource_type),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 使用统计表
CREATE TABLE IF NOT EXISTS usage_statistics (
    id VARCHAR(36) PRIMARY KEY,
    date DATE NOT NULL,
    total_users INT DEFAULT 0,
    active_users INT DEFAULT 0,
    new_users INT DEFAULT 0,
    total_knowledge_bases INT DEFAULT 0,
    new_documents INT DEFAULT 0,
    total_documents INT DEFAULT 0,
    total_chat_sessions INT DEFAULT 0,
    total_messages INT DEFAULT 0,
    total_questions INT DEFAULT 0,
    total_prompt_tokens BIGINT DEFAULT 0,
    total_completion_tokens BIGINT DEFAULT 0,
    total_tokens BIGINT DEFAULT 0,
    total_storage_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY unique_date (date),
    INDEX idx_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- LLM提供商表
CREATE TABLE IF NOT EXISTS llm_providers (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    provider_type VARCHAR(50) NOT NULL,
    api_key VARCHAR(500),
    api_base VARCHAR(500),
    api_version VARCHAR(50),
    default_model VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    config JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 检索器配置表
CREATE TABLE IF NOT EXISTS retriever_configs (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    search_type VARCHAR(50) DEFAULT 'similarity',
    top_k INT DEFAULT 5,
    score_threshold FLOAT DEFAULT 0.7,
    enable_rerank BOOLEAN DEFAULT FALSE,
    rerank_model VARCHAR(100),
    rerank_top_k INT DEFAULT 3,
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入默认数据

-- 默认管理员用户 (密码: admin123)
INSERT INTO users (id, username, email, hashed_password, full_name, is_superuser, status)
VALUES (
    'admin-default-id',
    'admin',
    'admin@example.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYA.qGZvKG6G',
    '系统管理员',
    TRUE,
    'active'
) ON DUPLICATE KEY UPDATE id=id;

-- 默认角色
INSERT INTO roles (id, name, description) VALUES
('role-admin-id', 'admin', '系统管理员'),
('role-user-id', 'user', '普通用户')
ON DUPLICATE KEY UPDATE id=id;

-- 默认权限
INSERT INTO permissions (id, code, name, description, resource_type, action) VALUES
('perm-kb-create', 'knowledge_base:create', '创建知识库', '创建新的知识库', 'knowledge_base', 'create'),
('perm-kb-read', 'knowledge_base:read', '查看知识库', '查看知识库内容', 'knowledge_base', 'read'),
('perm-kb-update', 'knowledge_base:update', '更新知识库', '更新知识库信息', 'knowledge_base', 'update'),
('perm-kb-delete', 'knowledge_base:delete', '删除知识库', '删除知识库', 'knowledge_base', 'delete'),
('perm-doc-create', 'document:create', '上传文档', '上传新文档', 'document', 'create'),
('perm-doc-read', 'document:read', '查看文档', '查看文档内容', 'document', 'read'),
('perm-doc-delete', 'document:delete', '删除文档', '删除文档', 'document', 'delete'),
('perm-chat-create', 'chat:create', '创建会话', '创建聊天会话', 'chat', 'create'),
('perm-chat-read', 'chat:read', '查看会话', '查看聊天会话', 'chat', 'read'),
('perm-chat-delete', 'chat:delete', '删除会话', '删除聊天会话', 'chat', 'delete'),
('perm-user-manage', 'user:manage', '管理用户', '管理所有用户', 'user', 'manage'),
('perm-system-config', 'system:config', '系统配置', '配置系统设置', 'system', 'config')
ON DUPLICATE KEY UPDATE id=id;

-- 关联角色权限
INSERT INTO role_permissions (role_id, permission_id) VALUES
('role-admin-id', 'perm-kb-create'),
('role-admin-id', 'perm-kb-read'),
('role-admin-id', 'perm-kb-update'),
('role-admin-id', 'perm-kb-delete'),
('role-admin-id', 'perm-doc-create'),
('role-admin-id', 'perm-doc-read'),
('role-admin-id', 'perm-doc-delete'),
('role-admin-id', 'perm-chat-create'),
('role-admin-id', 'perm-chat-read'),
('role-admin-id', 'perm-chat-delete'),
('role-admin-id', 'perm-user-manage'),
('role-admin-id', 'perm-system-config'),
('role-user-id', 'perm-kb-create'),
('role-user-id', 'perm-kb-read'),
('role-user-id', 'perm-kb-update'),
('role-user-id', 'perm-kb-delete'),
('role-user-id', 'perm-doc-create'),
('role-user-id', 'perm-doc-read'),
('role-user-id', 'perm-doc-delete'),
('role-user-id', 'perm-chat-create'),
('role-user-id', 'perm-chat-read'),
('role-user-id', 'perm-chat-delete')
ON DUPLICATE KEY UPDATE role_id=role_id;

-- 关联用户角色
INSERT INTO user_roles (user_id, role_id) VALUES
('admin-default-id', 'role-admin-id')
ON DUPLICATE KEY UPDATE user_id=user_id;

-- 默认系统设置
INSERT INTO system_settings (id, setting_key, setting_value, value_type, category, description) VALUES
('setting-site-name', 'site_name', '企业级RAG系统', 'string', 'general', '站点名称'),
('setting-max-file-size', 'max_file_size', '52428800', 'int', 'general', '最大文件大小（字节）'),
('setting-default-llm', 'default_llm_model', 'gpt-4-turbo-preview', 'string', 'llm', '默认LLM模型'),
('setting-default-embedding', 'default_embedding_model', 'text-embedding-3-small', 'string', 'llm', '默认嵌入模型'),
('setting-retrieval-top-k', 'retrieval_top_k', '5', 'int', 'retrieval', '检索返回结果数量')
ON DUPLICATE KEY UPDATE id=id;

-- 默认LLM提供商
INSERT INTO llm_providers (id, name, provider_type, default_model, is_active, is_default) VALUES
('provider-openai-default', 'OpenAI', 'openai', 'gpt-4-turbo-preview', TRUE, TRUE)
ON DUPLICATE KEY UPDATE id=id;

-- 默认检索器配置
INSERT INTO retriever_configs (id, name, description, search_type, top_k, score_threshold, is_active, is_default) VALUES
('retriever-default', '默认配置', '默认检索配置', 'similarity', 5, 0.7, TRUE, TRUE)
ON DUPLICATE KEY UPDATE id=id;

-- 完成
SELECT 'Database initialization completed successfully!' AS message;
