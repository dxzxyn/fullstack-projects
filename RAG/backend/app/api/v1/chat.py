"""
聊天会话API路由
"""
from typing import List, AsyncGenerator
from fastapi import APIRouter, Depends, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
import json

from app.core.database import get_session
from app.core.logging import get_logger
from app.core.exceptions import NotFoundError, BusinessLogicError, AuthorizationError
from app.models.user import User
from app.models.knowledge_base import KnowledgeBase
from app.models.chat import ChatSession, ChatMessage, MessageRole, MessageStatus
from app.repositories.knowledge_base import knowledge_base_repository
from app.repositories.chat import chat_session_repository, chat_message_repository, retrieval_result_repository
from app.schemas.chat import (
    ChatSessionCreate,
    ChatSessionUpdate,
    ChatSessionResponse,
    ChatSessionListResponse,
    ChatMessageCreate,
    ChatMessageResponse,
    ChatMessageListResponse,
    AskRequest,
    AskResponse,
    ChatHistoryResponse,
    RetrievalResultResponse,
    ResponseBase,
    PaginationParams,
    StreamChunk
)
from app.api.deps import get_current_active_user
from app.services.rag import rag_service

logger = get_logger(__name__)
router = APIRouter()


@router.get("/sessions", response_model=ChatSessionListResponse)
async def list_chat_sessions(
    pagination: PaginationParams = Depends(),
    knowledge_base_id: str = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取用户的聊天会话列表
    """
    filters = {"user_id": current_user.id}
    if knowledge_base_id:
        filters["knowledge_base_id"] = knowledge_base_id
    
    total = await chat_session_repository.count(db, filters)
    sessions = await chat_session_repository.get_by_user(
        db, current_user.id, pagination.offset, pagination.page_size
    )
    
    from app.schemas.base import PaginationInfo
    return ChatSessionListResponse(
        data=[ChatSessionResponse.model_validate(s) for s in sessions],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("/sessions", response_model=ChatSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_chat_session(
    session_data: ChatSessionCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    创建聊天会话
    """
    # 如果指定了知识库，检查权限
    if session_data.knowledge_base_id:
        kb = await knowledge_base_repository.get_by_id(db, session_data.knowledge_base_id)
        if not kb:
            raise NotFoundError("Knowledge base not found")
        
        if kb.owner_id != current_user.id and not kb.is_public and not current_user.is_superuser:
            raise AuthorizationError("You don't have permission to use this knowledge base")
    
    session_dict = session_data.model_dump()
    session_dict["user_id"] = current_user.id
    
    session = await chat_session_repository.create(db, session_dict)
    
    logger.info(
        "Chat session created",
        session_id=session.id,
        user_id=current_user.id
    )
    
    return ChatSessionResponse.model_validate(session)


@router.get("/sessions/{session_id}", response_model=ChatHistoryResponse)
async def get_chat_session(
    session_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取聊天会话详情和历史消息
    """
    session = await chat_session_repository.get_with_messages(db, session_id)
    if not session:
        raise NotFoundError("Chat session not found")
    
    if session.user_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to access this session")
    
    messages = await chat_message_repository.get_by_session(db, session_id)
    
    return ChatHistoryResponse(
        session=ChatSessionResponse.model_validate(session),
        messages=[ChatMessageResponse.model_validate(m) for m in messages]
    )


@router.put("/sessions/{session_id}", response_model=ChatSessionResponse)
async def update_chat_session(
    session_id: str,
    session_data: ChatSessionUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    更新聊天会话
    """
    session = await chat_session_repository.get_by_id(db, session_id)
    if not session:
        raise NotFoundError("Chat session not found")
    
    if session.user_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to update this session")
    
    update_dict = session_data.model_dump(exclude_unset=True)
    session = await chat_session_repository.update(db, session, update_dict)
    
    return ChatSessionResponse.model_validate(session)


@router.delete("/sessions/{session_id}", response_model=ResponseBase)
async def delete_chat_session(
    session_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    删除聊天会话
    """
    session = await chat_session_repository.get_by_id(db, session_id)
    if not session:
        raise NotFoundError("Chat session not found")
    
    if session.user_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to delete this session")
    
    await chat_session_repository.delete(db, session_id)
    
    logger.info(
        "Chat session deleted",
        session_id=session_id,
        deleted_by=current_user.id
    )
    
    return ResponseBase(message="Chat session deleted successfully")


@router.post("/ask", response_model=AskResponse)
async def ask_question(
    ask_request: AskRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    提问（非流式）
    
    - **question**: 问题内容
    - **session_id**: 会话ID（可选，不传则创建新会话）
    - **knowledge_base_id**: 知识库ID（可选）
    """
    # 获取或创建会话
    session = None
    if ask_request.session_id:
        session = await chat_session_repository.get_by_id(db, ask_request.session_id)
        if not session:
            raise NotFoundError("Chat session not found")
        if session.user_id != current_user.id:
            raise AuthorizationError("You don't have permission to use this session")
    else:
        # 创建新会话
        session_data = ChatSessionCreate(
            title=ask_request.question[:50] + "..." if len(ask_request.question) > 50 else ask_request.question,
            knowledge_base_id=ask_request.knowledge_base_id,
            temperature=ask_request.temperature,
            max_tokens=ask_request.max_tokens
        )
        session_dict = session_data.model_dump()
        session_dict["user_id"] = current_user.id
        session = await chat_session_repository.create(db, session_dict)
    
    # 检查知识库权限
    if session.knowledge_base_id:
        kb = await knowledge_base_repository.get_by_id(db, session.knowledge_base_id)
        if kb.owner_id != current_user.id and not kb.is_public and not current_user.is_superuser:
            raise AuthorizationError("You don't have permission to use this knowledge base")
    
    # 获取聊天历史
    chat_history = []
    previous_messages = await chat_message_repository.get_by_session(db, session.id)
    for msg in previous_messages:
        chat_history.append({
            "role": msg.role.value,
            "content": msg.content
        })
    
    # 1. 检索相关文档
    search_results = await rag_service.search(
        query=ask_request.question,
        knowledge_base_id=session.knowledge_base_id,
        top_k=5,
        score_threshold=0.7
    )
    
    # 2. 生成回答
    answer_result = await rag_service.generate_answer(
        question=ask_request.question,
        context=search_results,
        chat_history=chat_history,
        temperature=ask_request.temperature or session.temperature,
        max_tokens=ask_request.max_tokens or session.max_tokens
    )
    
    # 3. 保存用户消息
    user_message = await chat_message_repository.create(
        db,
        {
            "session_id": session.id,
            "role": MessageRole.USER,
            "content": ask_request.question,
            "status": MessageStatus.COMPLETED
        }
    )
    
    # 4. 保存助手消息
    assistant_message = await chat_message_repository.create(
        db,
        {
            "session_id": session.id,
            "role": MessageRole.ASSISTANT,
            "content": answer_result["answer"],
            "status": MessageStatus.COMPLETED,
            "response_time_ms": answer_result["response_time_ms"]
        }
    )
    
    # 5. 保存检索结果
    for idx, result in enumerate(search_results):
        await retrieval_result_repository.create(
            db,
            {
                "message_id": assistant_message.id,
                "document_id": result.document_id,
                "chunk_id": result.chunk_id,
                "content": result.content,
                "score": result.score,
                "rank": idx + 1,
                "document_title": result.document_title,
                "chunk_index": result.chunk_index,
                "page_number": result.page_number
            }
        )
    
    # 更新会话消息计数
    await chat_message_repository.update_session_message_count(db, session.id)
    
    await db.commit()
    
    logger.info(
        "Question answered",
        session_id=session.id,
        user_id=current_user.id,
        has_sources=len(search_results) > 0
    )
    
    return AskResponse(
        session_id=session.id,
        message_id=assistant_message.id,
        answer=answer_result["answer"],
        sources=[RetrievalResultResponse.model_validate(r) for r in search_results],
        tokens_used=0,  # TODO: 计算token使用量
        response_time_ms=answer_result["response_time_ms"]
    )


@router.post("/ask/stream")
async def ask_question_stream(
    ask_request: AskRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    提问（流式）
    
    返回Server-Sent Events流
    """
    async def event_generator():
        # 获取或创建会话
        session = None
        if ask_request.session_id:
            session = await chat_session_repository.get_by_id(db, ask_request.session_id)
            if not session:
                yield f"data: {json.dumps({'type': 'error', 'data': {'error': 'Session not found'}})}\n\n"
                return
        else:
            session_data = ChatSessionCreate(
                title=ask_request.question[:50] + "...",
                knowledge_base_id=ask_request.knowledge_base_id
            )
            session_dict = session_data.model_dump()
            session_dict["user_id"] = current_user.id
            session = await chat_session_repository.create(db, session_dict)
        
        # 获取聊天历史
        chat_history = []
        previous_messages = await chat_message_repository.get_by_session(db, session.id)
        for msg in previous_messages:
            chat_history.append({
                "role": msg.role.value,
                "content": msg.content
            })
        
        # 检索相关文档
        search_results = await rag_service.search(
            query=ask_request.question,
            knowledge_base_id=session.knowledge_base_id,
            top_k=5,
            score_threshold=0.7
        )
        
        # 保存用户消息
        await chat_message_repository.create(
            db,
            {
                "session_id": session.id,
                "role": MessageRole.USER,
                "content": ask_request.question,
                "status": MessageStatus.COMPLETED
            }
        )
        
        # 创建助手消息
        assistant_message = await chat_message_repository.create(
            db,
            {
                "session_id": session.id,
                "role": MessageRole.ASSISTANT,
                "content": "",
                "status": MessageStatus.STREAMING
            }
        )
        
        # 保存检索结果
        for idx, result in enumerate(search_results):
            await retrieval_result_repository.create(
                db,
                {
                    "message_id": assistant_message.id,
                    "document_id": result.document_id,
                    "chunk_id": result.chunk_id,
                    "content": result.content,
                    "score": result.score,
                    "rank": idx + 1,
                    "document_title": result.document_title,
                    "chunk_index": result.chunk_index,
                    "page_number": result.page_number
                }
            )
        
        await db.commit()
        
        # 发送会话ID
        yield f"data: {json.dumps({'type': 'session', 'data': {'session_id': session.id}})}\n\n"
        
        # 流式生成回答
        full_answer = ""
        async for chunk in rag_service.generate_answer_stream(
            question=ask_request.question,
            context=search_results,
            chat_history=chat_history,
            temperature=ask_request.temperature,
            max_tokens=ask_request.max_tokens
        ):
            if chunk.type == "content":
                full_answer += chunk.data.get("content", "")
            yield f"data: {json.dumps(chunk.model_dump())}\n\n"
        
        # 更新助手消息
        assistant_message.content = full_answer
        assistant_message.status = MessageStatus.COMPLETED
        await db.commit()
        
        # 更新会话消息计数
        await chat_message_repository.update_session_message_count(db, session.id)
        await db.commit()
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )
