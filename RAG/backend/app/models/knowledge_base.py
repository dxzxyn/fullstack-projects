"""
知识库模型
包含知识库、文档和文档块管理
"""
from datetime import datetime
from enum import Enum as PyEnum
from sqlalchemy import Column, String, Boolean, DateTime, Enum, Text, Integer, ForeignKey, JSON, Float
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class KnowledgeBaseStatus(str, PyEnum):
    """知识库状态"""
    ACTIVE = "active"
    INACTIVE = "inactive"
    MAINTENANCE = "maintenance"


class DocumentStatus(str, PyEnum):
    """文档状态"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    DELETED = "deleted"


class DocumentType(str, PyEnum):
    """文档类型"""
    PDF = "pdf"
    DOCX = "docx"
    TXT = "txt"
    MD = "md"
    HTML = "html"


class KnowledgeBase(Base):
    """知识库模型"""
    __tablename__ = "knowledge_bases"
    
    id = Column(String(36), primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    
    # 所有者
    owner_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    
    # 配置
    embedding_model = Column(String(100), default="text-embedding-3-small")
    chunk_size = Column(Integer, default=1000)
    chunk_overlap = Column(Integer, default=200)
    
    # 状态
    status = Column(Enum(KnowledgeBaseStatus), default=KnowledgeBaseStatus.ACTIVE)
    is_public = Column(Boolean, default=False)
    
    # 统计
    document_count = Column(Integer, default=0)
    total_chunks = Column(Integer, default=0)
    total_tokens = Column(Integer, default=0)
    
    # 元数据
    tags = Column(JSON, default=list)
    category = Column(String(100))
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    # 关联
    owner = relationship("User", back_populates="knowledge_bases")
    documents = relationship("Document", back_populates="knowledge_base", cascade="all, delete-orphan")
    chat_sessions = relationship("ChatSession", back_populates="knowledge_base")


class Document(Base):
    """文档模型"""
    __tablename__ = "documents"
    
    id = Column(String(36), primary_key=True, index=True)
    knowledge_base_id = Column(String(36), ForeignKey("knowledge_bases.id", ondelete="CASCADE"), nullable=False)
    
    # 文件信息
    filename = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, nullable=False)
    file_type = Column(Enum(DocumentType), nullable=False)
    mime_type = Column(String(100))
    
    # 内容
    title = Column(String(500))
    content_summary = Column(Text)
    
    # 处理状态
    status = Column(Enum(DocumentStatus), default=DocumentStatus.PENDING)
    processing_error = Column(Text)
    
    # 统计
    chunk_count = Column(Integer, default=0)
    total_tokens = Column(Integer, default=0)
    
    # 元数据
    metadata = Column(JSON, default=dict)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    processed_at = Column(DateTime(timezone=True))
    
    # 关联
    knowledge_base = relationship("KnowledgeBase", back_populates="documents")
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    """文档块模型 - 用于向量存储"""
    __tablename__ = "document_chunks"
    
    id = Column(String(36), primary_key=True, index=True)
    document_id = Column(String(36), ForeignKey("documents.id", ondelete="CASCADE"), nullable=False)
    
    # 内容
    content = Column(Text, nullable=False)
    chunk_index = Column(Integer, nullable=False)
    
    # 向量ID（在ChromaDB中的ID）
    vector_id = Column(String(100), unique=True, index=True)
    
    # 元数据
    page_number = Column(Integer)
    section_title = Column(String(500))
    metadata = Column(JSON, default=dict)
    
    # 统计
    token_count = Column(Integer)
    char_count = Column(Integer)
    
    # 时间戳
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # 关联
    document = relationship("Document", back_populates="chunks")
