"""
模型模块
导出所有数据库模型
"""
from app.core.database import Base

# 用户相关模型
from app.models.user import User, Role, Permission, UserSession

# 知识库相关模型
from app.models.knowledge_base import (
    KnowledgeBase,
    Document,
    DocumentChunk,
    KnowledgeBaseStatus,
    DocumentStatus,
    DocumentType
)

# 聊天相关模型
from app.models.chat import (
    ChatSession,
    ChatMessage,
    RetrievalResult,
    MessageRole,
    MessageStatus
)

# 系统相关模型
from app.models.system import (
    SystemSetting,
    AuditLog,
    UsageStatistics,
    LLMProvider,
    RetrieverConfig,
    SettingCategory,
    AuditAction
)

__all__ = [
    # Base
    "Base",
    
    # User
    "User",
    "Role",
    "Permission",
    "UserSession",
    
    # Knowledge Base
    "KnowledgeBase",
    "Document",
    "DocumentChunk",
    "KnowledgeBaseStatus",
    "DocumentStatus",
    "DocumentType",
    
    # Chat
    "ChatSession",
    "ChatMessage",
    "RetrievalResult",
    "MessageRole",
    "MessageStatus",
    
    # System
    "SystemSetting",
    "AuditLog",
    "UsageStatistics",
    "LLMProvider",
    "RetrieverConfig",
    "SettingCategory",
    "AuditAction",
]
