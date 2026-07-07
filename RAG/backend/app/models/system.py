"""
系统配置和监控模型
包含系统设置、使用统计和审计日志
"""
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import Column, String, DateTime, Enum, Text, JSON, Float, Integer, BigInteger
from sqlalchemy.sql import func

from app.core.database import Base


class SettingCategory(str, PyEnum):
    """设置分类"""
    GENERAL = "general"
    LLM = "llm"
    RETRIEVAL = "retrieval"
    SECURITY = "security"
    NOTIFICATION = "notification"


class AuditAction(str, PyEnum):
    """审计操作类型"""
    CREATE = "create"
    READ = "read"
    UPDATE = "update"
    DELETE = "delete"
    LOGIN = "login"
    LOGOUT = "logout"
    UPLOAD = "upload"
    DOWNLOAD = "download"


class SystemSetting(Base):
    """系统设置模型"""
    __tablename__ = "system_settings"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 设置信息
    key = Column(String(100), unique=True, index=True, nullable=False)
    value = Column(Text)
    value_type = Column(String(20), default="string")  # string, int, float, bool, json
    
    # 分类
    category = Column(Enum(SettingCategory), default=SettingCategory.GENERAL)
    
    # 描述
    description = Column(Text)
    is_editable = Column(Integer, default=1)
    is_visible = Column(Integer, default=1)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class AuditLog(Base):
    """审计日志模型"""
    __tablename__ = "audit_logs"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 操作信息
    user_id = Column(String(36))
    username = Column(String(50))
    action = Column(Enum(AuditAction), nullable=False)
    resource_type = Column(String(50))  # user, document, knowledge_base等
    resource_id = Column(String(36))
    
    # 详情
    description = Column(Text)
    old_values = Column(JSON)
    new_values = Column(JSON)
    
    # 请求信息
    ip_address = Column(String(45))
    user_agent = Column(Text)
    request_path = Column(String(500))
    request_method = Column(String(10))
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class UsageStatistics(Base):
    """使用统计模型"""
    __tablename__ = "usage_statistics"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 统计日期
    date = Column(DateTime(timezone=True), nullable=False, index=True)
    
    # 用户统计
    total_users = Column(Integer, default=0)
    active_users = Column(Integer, default=0)
    new_users = Column(Integer, default=0)
    
    # 知识库统计
    total_knowledge_bases = Column(Integer, default=0)
    new_documents = Column(Integer, default=0)
    total_documents = Column(Integer, default=0)
    
    # 聊天统计
    total_chat_sessions = Column(Integer, default=0)
    total_messages = Column(Integer, default=0)
    total_questions = Column(Integer, default=0)
    
    # Token使用统计
    total_prompt_tokens = Column(BigInteger, default=0)
    total_completion_tokens = Column(BigInteger, default=0)
    total_tokens = Column(BigInteger, default=0)
    
    # 存储统计
    total_storage_bytes = Column(BigInteger, default=0)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class LLMProvider(Base):
    """LLM提供商配置模型"""
    __tablename__ = "llm_providers"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 提供商信息
    name = Column(String(100), nullable=False)
    provider_type = Column(String(50), nullable=False)  # openai, azure, anthropic等
    
    # API配置
    api_key = Column(String(500))  # 加密存储
    api_base = Column(String(500))
    api_version = Column(String(50))
    
    # 默认模型
    default_model = Column(String(100))
    
    # 状态
    is_active = Column(Integer, default=1)
    is_default = Column(Integer, default=0)
    
    # 配置
    config = Column(JSON, default=dict)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class RetrieverConfig(Base):
    """检索器配置模型"""
    __tablename__ = "retriever_configs"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 配置名称
    name = Column(String(100), nullable=False)
    description = Column(Text)
    
    # 检索参数
    search_type = Column(String(50), default="similarity")  # similarity, mmr
    top_k = Column(Integer, default=5)
    score_threshold = Column(Float, default=0.7)
    
    # 重排序配置
    enable_rerank = Column(Integer, default=0)
    rerank_model = Column(String(100))
    rerank_top_k = Column(Integer, default=3)
    
    # 状态
    is_active = Column(Integer, default=1)
    is_default = Column(Integer, default=0)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
