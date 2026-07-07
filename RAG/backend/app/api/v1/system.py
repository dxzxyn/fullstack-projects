"""
系统管理API路由
"""
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.logging import get_logger
from app.core.config import settings
from app.core.exceptions import NotFoundError
from app.models.user import User
from app.schemas.system import (
    SystemSettingResponse,
    SystemSettingsBatchUpdate,
    SystemStatusResponse,
    SystemMetricsResponse,
    UsageStatisticsSummary,
    LLMProviderResponse,
    LLMProviderCreate,
    LLMProviderUpdate,
    LLMProviderListResponse,
    RetrieverConfigResponse,
    RetrieverConfigCreate,
    RetrieverConfigUpdate,
    RetrieverConfigListResponse,
    ResponseBase,
    PaginationParams
)
from app.api.deps import get_current_active_user, require_admin, require_superuser

logger = get_logger(__name__)
router = APIRouter()


@router.get("/status", response_model=SystemStatusResponse)
async def get_system_status(
    current_user: User = Depends(get_current_active_user)
):
    """
    获取系统状态
    """
    import time
    import psutil
    
    # 获取系统启动时间
    boot_time = psutil.boot_time()
    uptime_seconds = int(time.time() - boot_time)
    
    return SystemStatusResponse(
        status="healthy",
        version=settings.app_version,
        uptime_seconds=uptime_seconds,
        database_status="connected",
        redis_status="connected",  # TODO: 实际检查
        vector_store_status="connected"  # TODO: 实际检查
    )


@router.get("/metrics", response_model=SystemMetricsResponse)
async def get_system_metrics(
    current_user: User = Depends(require_admin)
):
    """
    获取系统指标（管理员）
    """
    import psutil
    
    cpu_percent = psutil.cpu_percent(interval=1)
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage('/')
    
    return SystemMetricsResponse(
        cpu_usage_percent=cpu_percent,
        memory_usage_percent=memory.percent,
        disk_usage_percent=disk.percent,
        active_connections=0,  # TODO: 实现连接计数
        request_count_1m=0,  # TODO: 实现请求计数
        average_response_time_ms=0  # TODO: 实现响应时间统计
    )


@router.get("/statistics", response_model=UsageStatisticsSummary)
async def get_usage_statistics(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取使用统计（管理员）
    """
    from datetime import datetime, timedelta
    from sqlalchemy import func
    from app.models import User as UserModel, KnowledgeBase, Document, ChatSession, ChatMessage
    
    today = datetime.now().date()
    
    # 今日统计
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())
    
    # 总用户数
    total_users = await db.execute(func.count(UserModel.id))
    total_users = total_users.scalar()
    
    # 今日新增用户
    new_users_today = await db.execute(
        func.count(UserModel.id).where(
            UserModel.created_at >= today_start,
            UserModel.created_at <= today_end
        )
    )
    new_users_today = new_users_today.scalar()
    
    # 总知识库数
    total_kbs = await db.execute(func.count(KnowledgeBase.id))
    total_kbs = total_kbs.scalar()
    
    # 总文档数
    total_docs = await db.execute(func.count(Document.id))
    total_docs = total_docs.scalar()
    
    # 今日新增文档
    new_docs_today = await db.execute(
        func.count(Document.id).where(
            Document.created_at >= today_start,
            Document.created_at <= today_end
        )
    )
    new_docs_today = new_docs_today.scalar()
    
    # 总会话数
    total_sessions = await db.execute(func.count(ChatSession.id))
    total_sessions = total_sessions.scalar()
    
    # 总消息数
    total_messages = await db.execute(func.count(ChatMessage.id))
    total_messages = total_messages.scalar()
    
    return UsageStatisticsSummary(
        today={
            "new_users": new_users_today,
            "new_documents": new_docs_today,
            "active_sessions": 0,  # TODO: 实现
            "total_tokens": 0  # TODO: 实现
        },
        this_week={
            "new_users": 0,  # TODO: 实现
            "new_documents": 0,
            "total_tokens": 0
        },
        this_month={
            "new_users": 0,
            "new_documents": 0,
            "total_tokens": 0
        },
        total={
            "total_users": total_users,
            "total_knowledge_bases": total_kbs,
            "total_documents": total_docs,
            "total_chat_sessions": total_sessions,
            "total_messages": total_messages
        }
    )


# ============ LLM提供商管理 ============

@router.get("/llm-providers", response_model=LLMProviderListResponse)
async def list_llm_providers(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取LLM提供商列表（管理员）
    """
    from app.models.system import LLMProvider
    
    total = await db.execute(func.count(LLMProvider.id))
    total = total.scalar()
    
    result = await db.execute(
        select(LLMProvider)
        .offset(pagination.offset)
        .limit(pagination.page_size)
    )
    providers = result.scalars().all()
    
    from app.schemas.base import PaginationInfo
    return LLMProviderListResponse(
        data=[LLMProviderResponse.model_validate(p) for p in providers],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("/llm-providers", response_model=LLMProviderResponse, status_code=status.HTTP_201_CREATED)
async def create_llm_provider(
    provider_data: LLMProviderCreate,
    current_user: User = Depends(require_superuser),
    db: AsyncSession = Depends(get_session)
):
    """
    创建LLM提供商（超级管理员）
    """
    from app.models.system import LLMProvider
    
    provider = LLMProvider(**provider_data.model_dump())
    db.add(provider)
    await db.flush()
    
    logger.info("LLM provider created", provider_id=provider.id, created_by=current_user.id)
    
    return LLMProviderResponse.model_validate(provider)


@router.put("/llm-providers/{provider_id}", response_model=LLMProviderResponse)
async def update_llm_provider(
    provider_id: str,
    provider_data: LLMProviderUpdate,
    current_user: User = Depends(require_superuser),
    db: AsyncSession = Depends(get_session)
):
    """
    更新LLM提供商（超级管理员）
    """
    from app.models.system import LLMProvider
    
    result = await db.execute(
        select(LLMProvider).where(LLMProvider.id == provider_id)
    )
    provider = result.scalar_one_or_none()
    
    if not provider:
        raise NotFoundError("LLM provider not found")
    
    update_dict = provider_data.model_dump(exclude_unset=True)
    for key, value in update_dict.items():
        setattr(provider, key, value)
    
    await db.flush()
    
    return LLMProviderResponse.model_validate(provider)


# ============ 检索器配置管理 ============

@router.get("/retriever-configs", response_model=RetrieverConfigListResponse)
async def list_retriever_configs(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取检索器配置列表（管理员）
    """
    from app.models.system import RetrieverConfig
    from sqlalchemy import func, select
    
    total = await db.execute(func.count(RetrieverConfig.id))
    total = total.scalar()
    
    result = await db.execute(
        select(RetrieverConfig)
        .offset(pagination.offset)
        .limit(pagination.page_size)
    )
    configs = result.scalars().all()
    
    from app.schemas.base import PaginationInfo
    return RetrieverConfigListResponse(
        data=[RetrieverConfigResponse.model_validate(c) for c in configs],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("/retriever-configs", response_model=RetrieverConfigResponse, status_code=status.HTTP_201_CREATED)
async def create_retriever_config(
    config_data: RetrieverConfigCreate,
    current_user: User = Depends(require_superuser),
    db: AsyncSession = Depends(get_session)
):
    """
    创建检索器配置（超级管理员）
    """
    from app.models.system import RetrieverConfig
    
    config = RetrieverConfig(**config_data.model_dump())
    db.add(config)
    await db.flush()
    
    logger.info("Retriever config created", config_id=config.id, created_by=current_user.id)
    
    return RetrieverConfigResponse.model_validate(config)
