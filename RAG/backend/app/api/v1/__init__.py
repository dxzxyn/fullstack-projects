"""
API V1版本路由
"""
from fastapi import APIRouter

from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.knowledge_bases import router as knowledge_bases_router
from app.api.v1.documents import router as documents_router
from app.api.v1.chat import router as chat_router
from app.api.v1.system import router as system_router

# 创建主路由
api_router = APIRouter(prefix="/v1")

# 注册子路由
api_router.include_router(auth_router, prefix="/auth", tags=["认证"])
api_router.include_router(users_router, prefix="/users", tags=["用户"])
api_router.include_router(knowledge_bases_router, prefix="/knowledge-bases", tags=["知识库"])
api_router.include_router(documents_router, prefix="/documents", tags=["文档"])
api_router.include_router(chat_router, prefix="/chat", tags=["聊天"])
api_router.include_router(system_router, prefix="/system", tags=["系统"])
