"""
知识库相关Schema
"""
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, validator
from datetime import datetime

from app.schemas.base import TimestampMixin, IDMixin, ResponseBase, PaginatedResponse, PaginationParams
from app.models.knowledge_base import KnowledgeBaseStatus, DocumentStatus, DocumentType


# ============ 知识库Schema ============

class KnowledgeBaseBase(BaseModel):
    """知识库基础信息"""
    name: str = Field(..., max_length=200, description="知识库名称")
    description: Optional[str] = Field(default=None, description="知识库描述")


class KnowledgeBaseCreate(KnowledgeBaseBase):
    """知识库创建Schema"""
    embedding_model: str = Field(default="text-embedding-3-small", description="嵌入模型")
    chunk_size: int = Field(default=1000, ge=100, le=5000, description="分块大小")
    chunk_overlap: int = Field(default=200, ge=0, le=1000, description="分块重叠")
    is_public: bool = Field(default=False, description="是否公开")
    tags: List[str] = Field(default_factory=list, description="标签")
    category: Optional[str] = Field(default=None, max_length=100, description="分类")


class KnowledgeBaseUpdate(BaseModel):
    """知识库更新Schema"""
    name: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None)
    is_public: Optional[bool] = Field(default=None)
    tags: Optional[List[str]] = Field(default=None)
    category: Optional[str] = Field(default=None, max_length=100)
    status: Optional[KnowledgeBaseStatus] = Field(default=None)


class KnowledgeBaseResponse(KnowledgeBaseBase, IDMixin, TimestampMixin):
    """知识库响应Schema"""
    owner_id: str = Field(description="所有者ID")
    embedding_model: str = Field(description="嵌入模型")
    chunk_size: int = Field(description="分块大小")
    chunk_overlap: int = Field(description="分块重叠")
    status: KnowledgeBaseStatus = Field(description="状态")
    is_public: bool = Field(description="是否公开")
    tags: List[str] = Field(default_factory=list, description="标签")
    category: Optional[str] = Field(default=None, description="分类")
    document_count: int = Field(default=0, description="文档数量")
    total_chunks: int = Field(default=0, description="总块数")
    total_tokens: int = Field(default=0, description="总Token数")
    
    class Config:
        from_attributes = True


class KnowledgeBaseListResponse(PaginatedResponse[KnowledgeBaseResponse]):
    """知识库列表响应"""
    pass


# ============ 文档Schema ============

class DocumentBase(BaseModel):
    """文档基础信息"""
    title: Optional[str] = Field(default=None, max_length=500, description="文档标题")


class DocumentCreate(DocumentBase):
    """文档创建Schema"""
    pass


class DocumentUpdate(BaseModel):
    """文档更新Schema"""
    title: Optional[str] = Field(default=None, max_length=500)


class DocumentResponse(DocumentBase, IDMixin, TimestampMixin):
    """文档响应Schema"""
    knowledge_base_id: str = Field(description="所属知识库ID")
    filename: str = Field(description="文件名")
    original_filename: str = Field(description="原始文件名")
    file_size: int = Field(description="文件大小（字节）")
    file_type: DocumentType = Field(description="文件类型")
    mime_type: Optional[str] = Field(default=None, description="MIME类型")
    content_summary: Optional[str] = Field(default=None, description="内容摘要")
    status: DocumentStatus = Field(description="处理状态")
    processing_error: Optional[str] = Field(default=None, description="处理错误信息")
    chunk_count: int = Field(default=0, description="块数量")
    total_tokens: int = Field(default=0, description="Token数量")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="元数据")
    processed_at: Optional[datetime] = Field(default=None, description="处理完成时间")
    
    class Config:
        from_attributes = True


class DocumentListResponse(PaginatedResponse[DocumentResponse]):
    """文档列表响应"""
    pass


# ============ 文档块Schema ============

class DocumentChunkResponse(IDMixin):
    """文档块响应Schema"""
    document_id: str = Field(description="所属文档ID")
    content: str = Field(description="内容")
    chunk_index: int = Field(description="块索引")
    page_number: Optional[int] = Field(default=None, description="页码")
    section_title: Optional[str] = Field(default=None, description="章节标题")
    token_count: Optional[int] = Field(default=None, description="Token数量")
    char_count: Optional[int] = Field(default=None, description="字符数量")
    created_at: datetime = Field(description="创建时间")
    
    class Config:
        from_attributes = True


# ============ 文件上传Schema ============

class FileUploadResponse(ResponseBase):
    """文件上传响应Schema"""
    document_id: str = Field(description="文档ID")
    filename: str = Field(description="文件名")
    file_size: int = Field(description="文件大小")
    status: DocumentStatus = Field(description="处理状态")
    message: str = Field(description="状态消息")


class BatchUploadResponse(ResponseBase):
    """批量上传响应Schema"""
    total_files: int = Field(description="总文件数")
    success_count: int = Field(description="成功数")
    failed_count: int = Field(description="失败数")
    results: List[FileUploadResponse] = Field(description="上传结果列表")


# ============ 检索Schema ============

class SearchRequest(BaseModel):
    """搜索请求Schema"""
    query: str = Field(..., min_length=1, max_length=1000, description="搜索查询")
    knowledge_base_id: Optional[str] = Field(default=None, description="知识库ID")
    top_k: int = Field(default=5, ge=1, le=20, description="返回结果数量")
    score_threshold: float = Field(default=0.7, ge=0, le=1, description="相似度阈值")


class SearchResult(BaseModel):
    """搜索结果Schema"""
    chunk_id: str = Field(description="块ID")
    document_id: str = Field(description="文档ID")
    document_title: str = Field(description="文档标题")
    content: str = Field(description="内容")
    score: float = Field(description="相似度分数")
    page_number: Optional[int] = Field(default=None, description="页码")
    chunk_index: int = Field(description="块索引")


class SearchResponse(ResponseBase):
    """搜索响应Schema"""
    query: str = Field(description="查询")
    results: List[SearchResult] = Field(description="搜索结果")
    total_results: int = Field(description="总结果数")
    search_time_ms: int = Field(description="搜索耗时（毫秒）")
