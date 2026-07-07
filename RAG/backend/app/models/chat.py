"""
聊天会话模型
包含会话、消息和检索结果管理
"""
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import Column, String, DateTime, Enum, Text, ForeignKey, JSON, Float, Integer
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class MessageRole(str, PyEnum):
    """消息角色"""
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"


class MessageStatus(str, PyEnum):
    """消息状态"""
    PENDING = "pending"
    STREAMING = "streaming"
    COMPLETED = "completed"
    FAILED = "failed"


class ChatSession(Base):
    """聊天会话模型"""
    __tablename__ = "chat_sessions"
    
    id = Column(String(36), primary_key=True, index=True)
    
    # 关联
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    knowledge_base_id = Column(String(36), ForeignKey("knowledge_bases.id"))
    
    # 会话信息
    title = Column(String(500))
    description = Column(Text)
    
    # 配置
    model_name = Column(String(100), default="gpt-4-turbo-preview")
    temperature = Column(Float, default=0.7)
    max_tokens = Column(Integer, default=4096)
    
    # 统计
    message_count = Column(Integer, default=0)
    total_tokens_used = Column(Integer, default=0)
    
    # 状态
    is_active = Column(Integer, default=1)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    # 关联
    user = relationship("User", back_populates="chat_sessions")
    knowledge_base = relationship("KnowledgeBase", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan")


class ChatMessage(Base):
    """聊天消息模型"""
    __tablename__ = "chat_messages"
    
    id = Column(String(36), primary_key=True, index=True)
    session_id = Column(String(36), ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False)
    
    # 消息内容
    role = Column(Enum(MessageRole), nullable=False)
    content = Column(Text, nullable=False)
    
    # 状态
    status = Column(Enum(MessageStatus), default=MessageStatus.COMPLETED)
    
    # Token使用统计
    prompt_tokens = Column(Integer, default=0)
    completion_tokens = Column(Integer, default=0)
    total_tokens = Column(Integer, default=0)
    
    # 响应时间（毫秒）
    response_time_ms = Column(Integer)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # 关联
    session = relationship("ChatSession", back_populates="messages")
    retrieval_results = relationship("RetrievalResult", back_populates="message", cascade="all, delete-orphan")


class RetrievalResult(Base):
    """检索结果模型 - 记录RAG检索的文档来源"""
    __tablename__ = "retrieval_results"
    
    id = Column(String(36), primary_key=True, index=True)
    message_id = Column(String(36), ForeignKey("chat_messages.id", ondelete="CASCADE"), nullable=False)
    
    # 来源文档
    document_id = Column(String(36), ForeignKey("documents.id"))
    chunk_id = Column(String(36), ForeignKey("document_chunks.id"))
    
    # 检索内容
    content = Column(Text, nullable=False)
    score = Column(Float, nullable=False)  # 相似度分数
    rank = Column(Integer, nullable=False)  # 排名
    
    # 元数据
    document_title = Column(String(500))
    chunk_index = Column(Integer)
    page_number = Column(Integer)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # 关联
    message = relationship("ChatMessage", back_populates="retrieval_results")
