"""
数据库模型 - 适配现有PostgreSQL表结构
"""
from sqlalchemy import Column, String, DateTime, Boolean, Integer, Text, ForeignKey, JSON, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from datetime import datetime

from app.db.database import Base


class User(Base):
    """用户表 - 使用现有表结构"""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(50), unique=True, nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 兼容属性
    @property
    def full_name(self):
        return self.username

    @property
    def is_active(self):
        return True

    @property
    def is_superuser(self):
        return self.username == "admin"

    @property
    def updated_at(self):
        return self.created_at


class KnowledgeBase(Base):
    """知识库表 - 适配现有表结构"""
    __tablename__ = "knowledge_bases"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    table_name = Column(String(100), nullable=False)
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 兼容属性
    @property
    def owner_id(self):
        return 1

    @property
    def is_public(self):
        return True

    @property
    def document_count(self):
        return 0

    @property
    def updated_at(self):
        return self.created_at


class Document(Base):
    """文档表 - 适配现有表结构"""
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    content_length = Column(Integer)

    # 兼容属性
    @property
    def filename(self):
        return self.title

    @property
    def original_filename(self):
        return self.title

    @property
    def file_path(self):
        return ""

    @property
    def file_type(self):
        return "txt"

    @property
    def file_size(self):
        return self.content_length or 0

    @property
    def knowledge_base_id(self):
        return 1

    @property
    def status(self):
        return "completed"

    @property
    def chunk_count(self):
        return 0

    @property
    def error_message(self):
        return None

    @property
    def updated_at(self):
        return self.created_at


class ChatSession(Base):
    """聊天会话表 - 适配现有表结构"""
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String(200), default="新会话")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    knowledge_base_id = Column(Integer, ForeignKey("knowledge_bases.id"))
    model_name = Column(String(50), default="gpt-3.5-turbo")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ChatMessage(Base):
    """聊天消息表 - 适配现有表结构"""
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    session_id = Column(Integer, ForeignKey("chat_sessions.id"), nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    sources = Column(JSONB, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
