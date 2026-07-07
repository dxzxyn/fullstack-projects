"""
聊天会话仓库类
"""
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import joinedload

from app.models.chat import ChatSession, ChatMessage, RetrievalResult
from app.repositories.base import BaseRepository


class ChatSessionRepository(BaseRepository[ChatSession]):
    """聊天会话仓库"""
    
    def __init__(self):
        super().__init__(ChatSession)
    
    async def get_by_user(
        self,
        db: AsyncSession,
        user_id: str,
        skip: int = 0,
        limit: int = 100,
        is_active: Optional[bool] = None
    ) -> List[ChatSession]:
        """获取用户的会话"""
        query = select(ChatSession).where(ChatSession.user_id == user_id)
        
        if is_active is not None:
            query = query.where(ChatSession.is_active == is_active)
        
        result = await db.execute(
            query.offset(skip).limit(limit).order_by(ChatSession.updated_at.desc())
        )
        return result.scalars().all()
    
    async def get_by_knowledge_base(
        self,
        db: AsyncSession,
        knowledge_base_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[ChatSession]:
        """获取知识库的会话"""
        result = await db.execute(
            select(ChatSession)
            .where(ChatSession.knowledge_base_id == knowledge_base_id)
            .offset(skip)
            .limit(limit)
            .order_by(ChatSession.created_at.desc())
        )
        return result.scalars().all()
    
    async def get_with_messages(
        self,
        db: AsyncSession,
        session_id: str
    ) -> Optional[ChatSession]:
        """获取会话及其消息"""
        result = await db.execute(
            select(ChatSession)
            .where(ChatSession.id == session_id)
            .options(
                joinedload(ChatSession.messages)
                .joinedload(ChatMessage.retrieval_results)
            )
        )
        return result.scalar_one_or_none()


class ChatMessageRepository(BaseRepository[ChatMessage]):
    """聊天消息仓库"""
    
    def __init__(self):
        super().__init__(ChatMessage)
    
    async def get_by_session(
        self,
        db: AsyncSession,
        session_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[ChatMessage]:
        """获取会话的消息"""
        result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .offset(skip)
            .limit(limit)
            .order_by(ChatMessage.created_at.asc())
        )
        return result.scalars().all()
    
    async def get_with_retrieval_results(
        self,
        db: AsyncSession,
        message_id: str
    ) -> Optional[ChatMessage]:
        """获取消息及其检索结果"""
        result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.id == message_id)
            .options(joinedload(ChatMessage.retrieval_results))
        )
        return result.scalar_one_or_none()
    
    async def count_by_session(
        self,
        db: AsyncSession,
        session_id: str
    ) -> int:
        """统计会话的消息数"""
        from sqlalchemy import func
        result = await db.execute(
            select(func.count(ChatMessage.id))
            .where(ChatMessage.session_id == session_id)
        )
        return result.scalar()
    
    async def update_session_message_count(
        self,
        db: AsyncSession,
        session_id: str
    ) -> None:
        """更新会话的消息计数"""
        count = await self.count_by_session(db, session_id)
        
        from app.models.chat import ChatSession
        result = await db.execute(
            select(ChatSession).where(ChatSession.id == session_id)
        )
        session = result.scalar_one_or_none()
        if session:
            session.message_count = count
            await db.flush()


class RetrievalResultRepository(BaseRepository[RetrievalResult]):
    """检索结果仓库"""
    
    def __init__(self):
        super().__init__(RetrievalResult)
    
    async def get_by_message(
        self,
        db: AsyncSession,
        message_id: str
    ) -> List[RetrievalResult]:
        """获取消息的检索结果"""
        result = await db.execute(
            select(RetrievalResult)
            .where(RetrievalResult.message_id == message_id)
            .order_by(RetrievalResult.rank)
        )
        return result.scalars().all()
    
    async def get_by_document(
        self,
        db: AsyncSession,
        document_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[RetrievalResult]:
        """获取文档被引用的检索结果"""
        result = await db.execute(
            select(RetrievalResult)
            .where(RetrievalResult.document_id == document_id)
            .offset(skip)
            .limit(limit)
            .order_by(RetrievalResult.created_at.desc())
        )
        return result.scalars().all()


# 仓库实例
chat_session_repository = ChatSessionRepository()
chat_message_repository = ChatMessageRepository()
retrieval_result_repository = RetrievalResultRepository()
