"""
知识库管理API路由
"""
from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.logging import get_logger
from app.core.exceptions import NotFoundError, BusinessLogicError, AuthorizationError
from app.models.user import User
from app.models.knowledge_base import KnowledgeBase, KnowledgeBaseStatus
from app.repositories.knowledge_base import knowledge_base_repository
from app.schemas.knowledge_base import (
    KnowledgeBaseCreate,
    KnowledgeBaseUpdate,
    KnowledgeBaseResponse,
    KnowledgeBaseListResponse,
    SearchRequest,
    SearchResponse,
    SearchResult,
    ResponseBase,
    PaginationParams
)
from app.api.deps import get_current_active_user
from app.services.rag import rag_service

logger = get_logger(__name__)
router = APIRouter()


@router.get("", response_model=KnowledgeBaseListResponse)
async def list_knowledge_bases(
    pagination: PaginationParams = Depends(),
    mine_only: bool = Query(False, description="仅显示自己的知识库"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取知识库列表
    
    - mine_only=true: 只返回自己创建的知识库
    - mine_only=false: 返回自己创建的和公开的知识库
    """
    if mine_only:
        total = await knowledge_base_repository.count(
            db, {"owner_id": current_user.id}
        )
        knowledge_bases = await knowledge_base_repository.get_by_owner(
            db, current_user.id, pagination.offset, pagination.page_size
        )
    else:
        total = await db.execute(
            select(KnowledgeBase).where(
                (KnowledgeBase.owner_id == current_user.id) |
                (KnowledgeBase.is_public == True)
            )
        )
        total = len(total.scalars().all())
        knowledge_bases = await knowledge_base_repository.get_accessible_knowledge_bases(
            db, current_user.id, pagination.offset, pagination.page_size
        )
    
    from app.schemas.base import PaginationInfo
    from sqlalchemy import select
    
    return KnowledgeBaseListResponse(
        data=[KnowledgeBaseResponse.model_validate(kb) for kb in knowledge_bases],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("", response_model=KnowledgeBaseResponse, status_code=status.HTTP_201_CREATED)
async def create_knowledge_base(
    kb_data: KnowledgeBaseCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    创建知识库
    """
    kb_dict = kb_data.model_dump()
    kb_dict["owner_id"] = current_user.id
    
    knowledge_base = await knowledge_base_repository.create(db, kb_dict)
    
    logger.info(
        "Knowledge base created",
        kb_id=knowledge_base.id,
        owner_id=current_user.id
    )
    
    return KnowledgeBaseResponse.model_validate(knowledge_base)


@router.get("/{kb_id}", response_model=KnowledgeBaseResponse)
async def get_knowledge_base(
    kb_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取知识库详情
    """
    knowledge_base = await knowledge_base_repository.get_by_id(db, kb_id)
    if not knowledge_base:
        raise NotFoundError("Knowledge base not found")
    
    # 检查访问权限
    if (knowledge_base.owner_id != current_user.id and 
        not knowledge_base.is_public and 
        not current_user.is_superuser):
        raise AuthorizationError("You don't have permission to access this knowledge base")
    
    return KnowledgeBaseResponse.model_validate(knowledge_base)


@router.put("/{kb_id}", response_model=KnowledgeBaseResponse)
async def update_knowledge_base(
    kb_id: str,
    kb_data: KnowledgeBaseUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    更新知识库
    """
    knowledge_base = await knowledge_base_repository.get_by_id(db, kb_id)
    if not knowledge_base:
        raise NotFoundError("Knowledge base not found")
    
    # 检查权限
    if knowledge_base.owner_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to update this knowledge base")
    
    update_dict = kb_data.model_dump(exclude_unset=True)
    knowledge_base = await knowledge_base_repository.update(db, knowledge_base, update_dict)
    
    logger.info(
        "Knowledge base updated",
        kb_id=kb_id,
        updated_by=current_user.id
    )
    
    return KnowledgeBaseResponse.model_validate(knowledge_base)


@router.delete("/{kb_id}", response_model=ResponseBase)
async def delete_knowledge_base(
    kb_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    删除知识库
    """
    knowledge_base = await knowledge_base_repository.get_by_id(db, kb_id)
    if not knowledge_base:
        raise NotFoundError("Knowledge base not found")
    
    # 检查权限
    if knowledge_base.owner_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to delete this knowledge base")
    
    # 删除知识库（级联删除文档）
    await knowledge_base_repository.delete(db, kb_id)
    
    logger.info(
        "Knowledge base deleted",
        kb_id=kb_id,
        deleted_by=current_user.id
    )
    
    return ResponseBase(message="Knowledge base deleted successfully")


@router.post("/{kb_id}/search", response_model=SearchResponse)
async def search_knowledge_base(
    kb_id: str,
    search_request: SearchRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    在知识库中搜索
    """
    knowledge_base = await knowledge_base_repository.get_by_id(db, kb_id)
    if not knowledge_base:
        raise NotFoundError("Knowledge base not found")
    
    # 检查访问权限
    if (knowledge_base.owner_id != current_user.id and 
        not knowledge_base.is_public and 
        not current_user.is_superuser):
        raise AuthorizationError("You don't have permission to search this knowledge base")
    
    # 执行搜索
    results = await rag_service.search(
        query=search_request.query,
        knowledge_base_id=kb_id,
        top_k=search_request.top_k,
        score_threshold=search_request.score_threshold
    )
    
    return SearchResponse(
        query=search_request.query,
        results=results,
        total_results=len(results),
        search_time_ms=0  # 实际时间在service中记录
    )
