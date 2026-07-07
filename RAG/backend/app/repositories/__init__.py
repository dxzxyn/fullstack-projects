"""
仓库模块
导出所有仓库实例
"""
from app.repositories.base import BaseRepository

from app.repositories.user import (
    user_repository,
    role_repository,
    permission_repository,
)

from app.repositories.knowledge_base import (
    knowledge_base_repository,
    document_repository,
    document_chunk_repository,
)

from app.repositories.chat import (
    chat_session_repository,
    chat_message_repository,
    retrieval_result_repository,
)

__all__ = [
    "BaseRepository",
    "user_repository",
    "role_repository",
    "permission_repository",
    "knowledge_base_repository",
    "document_repository",
    "document_chunk_repository",
    "chat_session_repository",
    "chat_message_repository",
    "retrieval_result_repository",
]
