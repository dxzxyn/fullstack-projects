"""
聊天会话相关Schema
"""
from typing import Optional, List, Dict, Any, AsyncGenerator
from pydantic import BaseModel, Field
from datetime import datetime

from app.schemas.base import TimestampMixin, IDMixin, ResponseBase, PaginatedResponse
from app.models.chat import MessageRole, MessageStatus


# ============ 聊天会话Schema ============

class ChatSessionBase(BaseModel):
    """聊天会话基础信息"""
    title: Optional[str] = Field(default=None, max_length=500, description="会话标题")
    description: Optional[str] = Field(default=None, description="会话描述")


class ChatSessionCreate(ChatSessionBase):
    """聊天会话创建Schema"""
    knowledge_base_id: Optional[str] = Field(default=None, description="关联知识库ID")
    model_name: str = Field(default="gpt-4-turbo-preview", description="模型名称")
    temperature: float = Field(default=0.7, ge=0, le=2, description="温度参数")
    max_tokens: int = Field(default=4096, ge=1, le=8192, description="最大Token数")


class ChatSessionUpdate(BaseModel):
    """聊天会话更新Schema"""
    title: Optional[str] = Field(default=None, max_length=500)
    description: Optional[str] = Field(default=None)
    is_active: Optional[bool] = Field(default=None)


class ChatSessionResponse(ChatSessionBase, IDMixin, TimestampMixin):
    """聊天会话响应Schema"""
    user_id: str = Field(description="用户ID")
    knowledge_base_id: Optional[str] = Field(default=None, description="知识库ID")
    model_name: str = Field(description="模型名称")
    temperature: float = Field(description="温度参数")
    max_tokens: int = Field(description="最大Token数")
    message_count: int = Field(default=0, description="消息数量")
    total_tokens_used: int = Field(default=0, description="总Token使用量")
    is_active: bool = Field(default=True, description="是否活跃")
    
    class Config:
        from_attributes = True


class ChatSessionListResponse(PaginatedResponse[ChatSessionResponse]):
    """聊天会话列表响应"""
    pass


# ============ 聊天消息Schema ============

class ChatMessageBase(BaseModel):
    """聊天消息基础信息"""
    content: str = Field(..., min_length=1, max_length=10000, description="消息内容")


class ChatMessageCreate(ChatMessageBase):
    """聊天消息创建Schema"""
    role: MessageRole = Field(default=MessageRole.USER, description="消息角色")


class ChatMessageResponse(ChatMessageBase, IDMixin):
    """聊天消息响应Schema"""
    session_id: str = Field(description="会话ID")
    role: MessageRole = Field(description="消息角色")
    status: MessageStatus = Field(description="消息状态")
    prompt_tokens: int = Field(default=0, description="提示Token数")
    completion_tokens: int = Field(default=0, description="完成Token数")
    total_tokens: int = Field(default=0, description="总Token数")
    response_time_ms: Optional[int] = Field(default=None, description="响应时间（毫秒）")
    created_at: datetime = Field(description="创建时间")
    retrieval_results: List["RetrievalResultResponse"] = Field(default_factory=list, description="检索结果")
    
    class Config:
        from_attributes = True


class ChatMessageListResponse(PaginatedResponse[ChatMessageResponse]):
    """聊天消息列表响应"""
    pass


# ============ 检索结果Schema ============

class RetrievalResultResponse(IDMixin):
    """检索结果响应Schema"""
    message_id: str = Field(description="消息ID")
    document_id: Optional[str] = Field(default=None, description="文档ID")
    chunk_id: Optional[str] = Field(default=None, description="块ID")
    content: str = Field(description="内容")
    score: float = Field(description="相似度分数")
    rank: int = Field(description="排名")
    document_title: Optional[str] = Field(default=None, description="文档标题")
    chunk_index: Optional[int] = Field(default=None, description="块索引")
    page_number: Optional[int] = Field(default=None, description="页码")
    created_at: datetime = Field(description="创建时间")
    
    class Config:
        from_attributes = True


# ============ 提问和回答Schema ============

class AskRequest(BaseModel):
    """提问请求Schema"""
    question: str = Field(..., min_length=1, max_length=2000, description="问题")
    session_id: Optional[str] = Field(default=None, description="会话ID（新建会话可不传）")
    knowledge_base_id: Optional[str] = Field(default=None, description="知识库ID")
    stream: bool = Field(default=True, description="是否流式返回")
    temperature: Optional[float] = Field(default=None, ge=0, le=2)
    max_tokens: Optional[int] = Field(default=None, ge=1, le=8192)


class AskResponse(ResponseBase):
    """提问响应Schema（非流式）"""
    session_id: str = Field(description="会话ID")
    message_id: str = Field(description="消息ID")
    answer: str = Field(description="回答内容")
    sources: List[RetrievalResultResponse] = Field(default_factory=list, description="来源")
    tokens_used: int = Field(description="Token使用量")
    response_time_ms: int = Field(description="响应时间（毫秒）")


class StreamChunk(BaseModel):
    """流式响应块"""
    type: str = Field(description="块类型：content/source/complete/error")
    data: Dict[str, Any] = Field(description="块数据")


class ChatHistoryResponse(ResponseBase):
    """聊天历史响应"""
    session: ChatSessionResponse = Field(description="会话信息")
    messages: List[ChatMessageResponse] = Field(description="消息列表")


# 解决循环引用
ChatMessageResponse.model_rebuild()
