"""
知识库仓库类
"""
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_
from sqlalchemy.orm import joinedload

from app.models.knowledge_base import KnowledgeBase, Document, DocumentChunk
from app.repositories.base import BaseRepository


class KnowledgeBaseRepository(BaseRepository[KnowledgeBase]):
    """知识库仓库"""
    
    def __init__(self):
        super().__init__(KnowledgeBase)
    
    async def get_by_owner(
        self,
        db: AsyncSession,
        owner_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[KnowledgeBase]:
        """获取用户的知识库"""
        result = await db.execute(
            select(KnowledgeBase)
            .where(KnowledgeBase.owner_id == owner_id)
            .offset(skip)
            .limit(limit)
            .order_by(KnowledgeBase.created_at.desc())
        )
        return result.scalars().all()
    
    async def get_public_knowledge_bases(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100
    ) -> List[KnowledgeBase]:
        """获取公开的知识库"""
        result = await db.execute(
            select(KnowledgeBase)
            .where(KnowledgeBase.is_public == True)
            .offset(skip)
            .limit(limit)
            .order_by(KnowledgeBase.created_at.desc())
        )
        return result.scalars().all()
    
    async def get_accessible_knowledge_bases(
        self,
        db: AsyncSession,
        user_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[KnowledgeBase]:
        """获取用户可访问的知识库（自己的+公开的）"""
        result = await db.execute(
            select(KnowledgeBase)
            .where(
                or_(
                    KnowledgeBase.owner_id == user_id,
                    KnowledgeBase.is_public == True
                )
            )
            .offset(skip)
            .limit(limit)
            .order_by(KnowledgeBase.created_at.desc())
        )
        return result.scalars().all()
    
    async def update_document_count(
        self,
        db: AsyncSession,
        knowledge_base_id: str
    ) -> None:
        """更新文档计数"""
        from sqlalchemy import func
        result = await db.execute(
            select(func.count(Document.id))
            .where(Document.knowledge_base_id == knowledge_base_id)
        )
        count = result.scalar()
        
        kb = await self.get_by_id(db, knowledge_base_id)
        if kb:
            kb.document_count = count
            await db.flush()


class DocumentRepository(BaseRepository[Document]):
    """文档仓库"""
    
    def __init__(self):
        super().__init__(Document)
    
    async def get_by_knowledge_base(
        self,
        db: AsyncSession,
        knowledge_base_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[Document]:
        """获取知识库的文档"""
        result = await db.execute(
            select(Document)
            .where(Document.knowledge_base_id == knowledge_base_id)
            .offset(skip)
            .limit(limit)
            .order_by(Document.created_at.desc())
        )
        return result.scalars().all()
    
    async def count_by_knowledge_base(
        self,
        db: AsyncSession,
        knowledge_base_id: str
    ) -> int:
        """统计知识库的文档数"""
        from sqlalchemy import func
        result = await db.execute(
            select(func.count(Document.id))
            .where(Document.knowledge_base_id == knowledge_base_id)
        )
        return result.scalar()
    
    async def get_by_status(
        self,
        db: AsyncSession,
        status: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[Document]:
        """根据状态获取文档"""
        result = await db.execute(
            select(Document)
            .where(Document.status == status)
            .offset(skip)
            .limit(limit)
        )
        return result.scalars().all()


class DocumentChunkRepository(BaseRepository[DocumentChunk]):
    """文档块仓库"""
    
    def __init__(self):
        super().__init__(DocumentChunk)
    
    async def get_by_document(
        self,
        db: AsyncSession,
        document_id: str,
        skip: int = 0,
        limit: int = 100
    ) -> List[DocumentChunk]:
        """获取文档的块"""
        result = await db.execute(
            select(DocumentChunk)
            .where(DocumentChunk.document_id == document_id)
            .offset(skip)
            .limit(limit)
            .order_by(DocumentChunk.chunk_index)
        )
        return result.scalars().all()
    
    async def get_by_vector_ids(
        self,
        db: AsyncSession,
        vector_ids: List[str]
    ) -> List[DocumentChunk]:
        """根据向量ID获取文档块"""
        result = await db.execute(
            select(DocumentChunk)
            .where(DocumentChunk.vector_id.in_(vector_ids))
        )
        return result.scalars().all()
    
    async def delete_by_document(
        self,
        db: AsyncSession,
        document_id: str
    ) -> int:
        """删除文档的所有块"""
        from sqlalchemy import delete
        result = await db.execute(
            delete(DocumentChunk).where(DocumentChunk.document_id == document_id)
        )
        return result.rowcount


# 仓库实例
knowledge_base_repository = KnowledgeBaseRepository()
document_repository = DocumentRepository()
document_chunk_repository = DocumentChunkRepository()
