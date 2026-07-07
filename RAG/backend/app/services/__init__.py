"""
服务模块
导出所有服务实例
"""
from app.services.auth import auth_service, get_current_user_dependency, get_current_active_user
from app.services.rag import rag_service
from app.services.document_processor import document_processor_service

__all__ = [
    "auth_service",
    "rag_service",
    "document_processor_service",
    "get_current_user_dependency",
    "get_current_active_user",
]
