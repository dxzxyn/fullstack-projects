"""
文档管理API路由
"""
from typing import List
from fastapi import APIRouter, Depends, UploadFile, File, Form, status, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.logging import get_logger
from app.core.exceptions import NotFoundError, BusinessLogicError, AuthorizationError
from app.models.user import User
from app.models.knowledge_base import KnowledgeBase, Document, DocumentStatus
from app.repositories.knowledge_base import knowledge_base_repository, document_repository
from app.schemas.knowledge_base import (
    DocumentCreate,
    DocumentUpdate,
    DocumentResponse,
    DocumentListResponse,
    FileUploadResponse,
    BatchUploadResponse,
    ResponseBase,
    PaginationParams
)
from app.api.deps import get_current_active_user
from app.services.document_processor import document_processor_service

logger = get_logger(__name__)
router = APIRouter()


@router.get("", response_model=DocumentListResponse)
async def list_documents(
    knowledge_base_id: str,
    pagination: PaginationParams = Depends(),
    status: DocumentStatus = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取知识库的文档列表
    """
    # 检查知识库访问权限
    kb = await knowledge_base_repository.get_by_id(db, knowledge_base_id)
    if not kb:
        raise NotFoundError("Knowledge base not found")
    
    if kb.owner_id != current_user.id and not kb.is_public and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to access this knowledge base")
    
    filters = {"knowledge_base_id": knowledge_base_id}
    if status:
        filters["status"] = status
    
    total = await document_repository.count(db, filters)
    documents = await document_repository.get_by_knowledge_base(
        db, knowledge_base_id, pagination.offset, pagination.page_size
    )
    
    from app.schemas.base import PaginationInfo
    return DocumentListResponse(
        data=[DocumentResponse.model_validate(d) for d in documents],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("/upload", response_model=FileUploadResponse)
async def upload_document(
    background_tasks: BackgroundTasks,
    knowledge_base_id: str = Form(...),
    file: UploadFile = File(...),
    title: str = Form(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    上传文档到知识库
    
    - **knowledge_base_id**: 知识库ID
    - **file**: 要上传的文件（支持PDF、DOCX、TXT、MD）
    - **title**: 文档标题（可选，默认使用文件名）
    """
    # 检查知识库权限
    kb = await knowledge_base_repository.get_by_id(db, knowledge_base_id)
    if not kb:
        raise NotFoundError("Knowledge base not found")
    
    if kb.owner_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to upload to this knowledge base")
    
    # 读取文件内容
    content = await file.read()
    file_size = len(content)
    
    # 验证文件
    document_processor_service._validate_file(file.filename, file_size)
    
    # 保存文件
    file_path = await document_processor_service.save_uploaded_file(content, file.filename)
    
    # 创建文档记录
    doc_type = document_processor_service._get_document_type(file.filename)
    document = await document_repository.create(
        db,
        {
            "knowledge_base_id": knowledge_base_id,
            "filename": file_path.split('/')[-1],
            "original_filename": file.filename,
            "file_path": file_path,
            "file_size": file_size,
            "file_type": doc_type,
            "mime_type": file.content_type,
            "title": title or file.filename,
            "status": DocumentStatus.PENDING
        }
    )
    
    # 异步处理文档
    background_tasks.add_task(
        process_document_task,
        document.id,
        kb.chunk_size,
        kb.chunk_overlap
    )
    
    logger.info(
        "Document uploaded",
        document_id=document.id,
        kb_id=knowledge_base_id,
        uploaded_by=current_user.id
    )
    
    return FileUploadResponse(
        document_id=document.id,
        filename=file.filename,
        file_size=file_size,
        status=DocumentStatus.PENDING,
        message="Document uploaded successfully, processing in background"
    )


@router.post("/batch-upload", response_model=BatchUploadResponse)
async def batch_upload_documents(
    background_tasks: BackgroundTasks,
    knowledge_base_id: str = Form(...),
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    批量上传文档
    
    - **knowledge_base_id**: 知识库ID
    - **files**: 要上传的文件列表
    """
    # 检查知识库权限
    kb = await knowledge_base_repository.get_by_id(db, knowledge_base_id)
    if not kb:
        raise NotFoundError("Knowledge base not found")
    
    if kb.owner_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to upload to this knowledge base")
    
    results = []
    success_count = 0
    failed_count = 0
    
    for file in files:
        try:
            content = await file.read()
            file_size = len(content)
            
            # 验证文件
            document_processor_service._validate_file(file.filename, file_size)
            
            # 保存文件
            file_path = await document_processor_service.save_uploaded_file(content, file.filename)
            
            # 创建文档记录
            doc_type = document_processor_service._get_document_type(file.filename)
            document = await document_repository.create(
                db,
                {
                    "knowledge_base_id": knowledge_base_id,
                    "filename": file_path.split('/')[-1],
                    "original_filename": file.filename,
                    "file_path": file_path,
                    "file_size": file_size,
                    "file_type": doc_type,
                    "mime_type": file.content_type,
                    "title": file.filename,
                    "status": DocumentStatus.PENDING
                }
            )
            
            # 异步处理
            background_tasks.add_task(
                process_document_task,
                document.id,
                kb.chunk_size,
                kb.chunk_overlap
            )
            
            results.append(FileUploadResponse(
                document_id=document.id,
                filename=file.filename,
                file_size=file_size,
                status=DocumentStatus.PENDING,
                message="Uploaded successfully"
            ))
            success_count += 1
            
        except Exception as e:
            results.append(FileUploadResponse(
                document_id="",
                filename=file.filename,
                file_size=0,
                status=DocumentStatus.FAILED,
                message=str(e)
            ))
            failed_count += 1
    
    await db.commit()
    
    logger.info(
        "Batch upload completed",
        kb_id=knowledge_base_id,
        total=len(files),
        success=success_count,
        failed=failed_count
    )
    
    return BatchUploadResponse(
        total_files=len(files),
        success_count=success_count,
        failed_count=failed_count,
        results=results
    )


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    获取文档详情
    """
    document = await document_repository.get_by_id(db, document_id)
    if not document:
        raise NotFoundError("Document not found")
    
    # 检查权限
    kb = await knowledge_base_repository.get_by_id(db, document.knowledge_base_id)
    if kb.owner_id != current_user.id and not kb.is_public and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to access this document")
    
    return DocumentResponse.model_validate(document)


@router.delete("/{document_id}", response_model=ResponseBase)
async def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    删除文档
    """
    document = await document_repository.get_by_id(db, document_id)
    if not document:
        raise NotFoundError("Document not found")
    
    # 检查权限
    kb = await knowledge_base_repository.get_by_id(db, document.knowledge_base_id)
    if kb.owner_id != current_user.id and not current_user.is_superuser:
        raise AuthorizationError("You don't have permission to delete this document")
    
    # 删除文档
    await document_processor_service.delete_document(db, document_id)
    
    logger.info(
        "Document deleted",
        document_id=document_id,
        deleted_by=current_user.id
    )
    
    return ResponseBase(message="Document deleted successfully")


# 后台任务函数
async def process_document_task(document_id: str, chunk_size: int, chunk_overlap: int):
    """后台处理文档任务"""
    from app.core.database import init_database, close_database
    
    try:
        await init_database()
        
        from sqlalchemy.ext.asyncio import AsyncSession
        from app.core.database import _async_session_maker
        
        async with _async_session_maker() as db:
            await document_processor_service.process_document(
                db, document_id, chunk_size, chunk_overlap
            )
            await db.commit()
            
    except Exception as e:
        logger.error("Background document processing failed", error=str(e), document_id=document_id)
    finally:
        await close_database()
