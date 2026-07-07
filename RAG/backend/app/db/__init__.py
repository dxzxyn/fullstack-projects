# 数据库模块
from app.db.database import Base, engine, AsyncSessionLocal, get_db, init_db, close_db
from app.db.models_existing import User, KnowledgeBase, Document, ChatSession, ChatMessage

__all__ = [
    "Base",
    "engine",
    "AsyncSessionLocal",
    "get_db",
    "init_db",
    "close_db",
    "User",
    "KnowledgeBase",
    "Document",
    "ChatSession",
    "ChatMessage",
]
