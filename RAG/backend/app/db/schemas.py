"""
Pydantic模型 - 数据验证
"""
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# 用户相关
class UserBase(BaseModel):
    username: str
    email: str
    full_name: Optional[str] = None


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = None
    password: Optional[str] = None


class UserInDB(UserBase):
    id: int
    is_active: bool
    is_superuser: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class UserResponse(UserInDB):
    pass


# 认证相关
class Token(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenWithUser(Token):
    user: UserResponse


class LoginRequest(BaseModel):
    username: str
    password: str


# 知识库相关
class KnowledgeBaseBase(BaseModel):
    name: str
    description: Optional[str] = None
    is_public: bool = False


class KnowledgeBaseCreate(KnowledgeBaseBase):
    pass


class KnowledgeBaseUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_public: Optional[bool] = None


class KnowledgeBaseInDB(KnowledgeBaseBase):
    id: int
    owner_id: int
    document_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class KnowledgeBaseResponse(KnowledgeBaseInDB):
    pass


# 文档相关
class DocumentBase(BaseModel):
    filename: str
    original_filename: Optional[str] = None
    file_type: Optional[str] = None
    file_size: Optional[int] = None


class DocumentCreate(DocumentBase):
    knowledge_base_id: int
    file_path: str


class DocumentInDB(DocumentBase):
    id: int
    knowledge_base_id: int
    status: str
    chunk_count: int
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentResponse(DocumentInDB):
    pass


# 聊天相关
class ChatMessageBase(BaseModel):
    role: str
    content: str


class ChatMessageCreate(ChatMessageBase):
    session_id: int
    sources: Optional[List[dict]] = None


class ChatMessageInDB(ChatMessageBase):
    id: int
    session_id: int
    sources: List[dict]
    created_at: datetime

    class Config:
        from_attributes = True


class ChatMessageResponse(ChatMessageInDB):
    pass


class ChatSessionBase(BaseModel):
    title: Optional[str] = "新会话"
    knowledge_base_id: Optional[int] = None
    model_name: str = "gpt-3.5-turbo"


class ChatSessionCreate(ChatSessionBase):
    pass


class ChatSessionUpdate(BaseModel):
    title: Optional[str] = None


class ChatSessionInDB(ChatSessionBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    messages: List[ChatMessageResponse] = []

    class Config:
        from_attributes = True


class ChatSessionResponse(ChatSessionInDB):
    pass


# 问答请求
class ChatRequest(BaseModel):
    question: str
    session_id: Optional[int] = None
    knowledge_base_id: Optional[int] = None
    model_name: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str
    session_id: int
    sources: List[dict] = []


# 通用响应
class ResponseBase(BaseModel):
    success: bool
    message: Optional[str] = None


class DataResponse(ResponseBase):
    data: Optional[dict] = None


class ListResponse(ResponseBase):
    data: List[dict] = []
    total: int = 0
    page: int = 1
    page_size: int = 10
