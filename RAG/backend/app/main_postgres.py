"""
FastAPI主应用 - PostgreSQL完整版
"""
from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional, List
from jose import JWTError, jwt
from passlib.context import CryptContext
import os
import uuid

from app.db.database import init_db, close_db, get_db, AsyncSessionLocal
from app.db.models import User, KnowledgeBase, Document, ChatSession, ChatMessage
from app.db.schemas import (
    UserCreate, UserResponse, LoginRequest, TokenWithUser,
    KnowledgeBaseCreate, KnowledgeBaseResponse, KnowledgeBaseUpdate,
    DocumentCreate, DocumentResponse,
    ChatSessionCreate, ChatSessionResponse, ChatRequest, ChatResponse,
    ChatMessageCreate, ChatMessageResponse
)
from sqlalchemy import select, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

# 安全配置
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-minimum-32-characters-long")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()


# 密码工具
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if user is None:
        raise credentials_exception
    return user


# 生命周期管理
@asynccontextmanager
async def lifespan(app: FastAPI):
    # 启动时初始化数据库
    await init_db()
    print("数据库已初始化")
    yield
    # 关闭时清理
    await close_db()
    print("数据库连接已关闭")


# 创建应用
app = FastAPI(
    title="Enterprise RAG System",
    version="1.0.0",
    description="企业级RAG系统 - PostgreSQL版",
    lifespan=lifespan
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ========== 健康检查 ==========
@app.get("/")
async def root():
    return {"name": "Enterprise RAG System", "version": "1.0.0", "status": "running"}


@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}


# ========== 认证接口 ==========
@app.post("/api/v1/auth/login", response_model=TokenWithUser)
async def login(login_data: LoginRequest, db: AsyncSession = Depends(get_db)):
    # 查询用户
    result = await db.execute(select(User).where(User.username == login_data.username))
    user = result.scalar_one_or_none()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户名或密码错误"
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="用户已被禁用"
        )

    # 生成token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)

    access_token = create_access_token(
        data={"sub": user.username, "type": "access"},
        expires_delta=access_token_expires
    )
    refresh_token = create_access_token(
        data={"sub": user.username, "type": "refresh"},
        expires_delta=refresh_token_expires
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user
    }


@app.post("/api/v1/auth/refresh", response_model=TokenWithUser)
async def refresh_token(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        token_type = payload.get("type")
        username = payload.get("sub")

        if token_type != "refresh" or not username:
            raise HTTPException(status_code=401, detail="Invalid refresh token")

        result = await db.execute(select(User).where(User.username == username))
        user = result.scalar_one_or_none()

        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="User not found or inactive")

        # 生成新token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        refresh_token_expires = timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)

        new_access_token = create_access_token(
            data={"sub": user.username, "type": "access"},
            expires_delta=access_token_expires
        )
        new_refresh_token = create_access_token(
            data={"sub": user.username, "type": "refresh"},
            expires_delta=refresh_token_expires
        )

        return {
            "access_token": new_access_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer",
            "user": user
        }
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")


@app.get("/api/v1/auth/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user


# ========== 用户管理 ==========
@app.post("/api/v1/users", response_model=UserResponse)
async def create_user(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 检查权限
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="权限不足")

    # 检查用户名是否已存在
    result = await db.execute(select(User).where(User.username == user_data.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="用户名已存在")

    # 检查邮箱是否已存在
    result = await db.execute(select(User).where(User.email == user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="邮箱已存在")

    # 创建用户
    new_user = User(
        id=uuid.uuid4(),
        username=user_data.username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        full_name=user_data.full_name,
        is_active=True,
        is_superuser=False
    )

    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    return new_user


@app.get("/api/v1/users", response_model=List[UserResponse])
async def list_users(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="权限不足")

    result = await db.execute(select(User).offset(skip).limit(limit))
    users = result.scalars().all()
    return list(users)


# ========== 知识库管理 ==========
@app.post("/api/v1/knowledge-bases", response_model=KnowledgeBaseResponse)
async def create_knowledge_base(
    kb_data: KnowledgeBaseCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    new_kb = KnowledgeBase(
        id=uuid.uuid4(),
        name=kb_data.name,
        description=kb_data.description,
        owner_id=current_user.id,
        is_public=kb_data.is_public,
        document_count=0
    )

    db.add(new_kb)
    await db.commit()
    await db.refresh(new_kb)

    return new_kb


@app.get("/api/v1/knowledge-bases", response_model=List[KnowledgeBaseResponse])
async def list_knowledge_bases(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 查询自己的知识库 + 公开的知识库
    result = await db.execute(
        select(KnowledgeBase)
        .where(
            (KnowledgeBase.owner_id == current_user.id) | (KnowledgeBase.is_public == True)
        )
        .offset(skip)
        .limit(limit)
    )
    kbs = result.scalars().all()
    return list(kbs)


@app.get("/api/v1/knowledge-bases/{kb_id}", response_model=KnowledgeBaseResponse)
async def get_knowledge_base(
    kb_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(KnowledgeBase).where(KnowledgeBase.id == kb_id))
    kb = result.scalar_one_or_none()

    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if kb.owner_id != current_user.id and not kb.is_public and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权访问此知识库")

    return kb


@app.put("/api/v1/knowledge-bases/{kb_id}", response_model=KnowledgeBaseResponse)
async def update_knowledge_base(
    kb_id: uuid.UUID,
    kb_data: KnowledgeBaseUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(KnowledgeBase).where(KnowledgeBase.id == kb_id))
    kb = result.scalar_one_or_none()

    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if kb.owner_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权修改此知识库")

    # 更新字段
    if kb_data.name is not None:
        kb.name = kb_data.name
    if kb_data.description is not None:
        kb.description = kb_data.description
    if kb_data.is_public is not None:
        kb.is_public = kb_data.is_public

    await db.commit()
    await db.refresh(kb)

    return kb


@app.delete("/api/v1/knowledge-bases/{kb_id}")
async def delete_knowledge_base(
    kb_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(KnowledgeBase).where(KnowledgeBase.id == kb_id))
    kb = result.scalar_one_or_none()

    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if kb.owner_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权删除此知识库")

    await db.delete(kb)
    await db.commit()

    return {"success": True, "message": "知识库已删除"}


# ========== 文档管理 ==========
@app.post("/api/v1/documents", response_model=DocumentResponse)
async def create_document(
    doc_data: DocumentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 检查知识库是否存在且属于当前用户
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc_data.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if kb.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此知识库添加文档")

    # 创建文档记录
    new_doc = Document(
        id=uuid.uuid4(),
        filename=doc_data.filename,
        original_filename=doc_data.original_filename,
        file_path=doc_data.file_path,
        file_type=doc_data.file_type,
        file_size=doc_data.file_size,
        knowledge_base_id=doc_data.knowledge_base_id,
        status="pending",
        chunk_count=0
    )

    db.add(new_doc)

    # 更新知识库文档计数
    kb.document_count += 1

    await db.commit()
    await db.refresh(new_doc)

    return new_doc


@app.get("/api/v1/documents", response_model=List[DocumentResponse])
async def list_documents(
    knowledge_base_id: Optional[uuid.UUID] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = select(Document)

    if knowledge_base_id:
        query = query.where(Document.knowledge_base_id == knowledge_base_id)

    # 检查权限 - 只能查看自己有权限的知识库的文档
    if knowledge_base_id:
        result = await db.execute(
            select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id)
        )
        kb = result.scalar_one_or_none()
        if kb and kb.owner_id != current_user.id and not kb.is_public:
            raise HTTPException(status_code=403, detail="无权查看此知识库的文档")

    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    documents = result.scalars().all()

    return list(documents)


@app.get("/api/v1/documents/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    # 检查权限
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if kb and kb.owner_id != current_user.id and not kb.is_public:
        raise HTTPException(status_code=403, detail="无权查看此文档")

    return doc


@app.delete("/api/v1/documents/{doc_id}")
async def delete_document(
    doc_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    # 检查权限
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if kb and kb.owner_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权删除此文档")

    # 更新知识库文档计数
    if kb:
        kb.document_count = max(0, kb.document_count - 1)

    await db.delete(doc)
    await db.commit()

    return {"success": True, "message": "文档已删除"}


# ========== 聊天会话 ==========
@app.post("/api/v1/chat/sessions", response_model=ChatSessionResponse)
async def create_chat_session(
    session_data: ChatSessionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 如果指定了知识库，检查权限
    if session_data.knowledge_base_id:
        result = await db.execute(
            select(KnowledgeBase).where(KnowledgeBase.id == session_data.knowledge_base_id)
        )
        kb = result.scalar_one_or_none()

        if not kb:
            raise HTTPException(status_code=404, detail="知识库不存在")

        if kb.owner_id != current_user.id and not kb.is_public:
            raise HTTPException(status_code=403, detail="无权使用此知识库")

    new_session = ChatSession(
        id=uuid.uuid4(),
        title=session_data.title or "新会话",
        user_id=current_user.id,
        knowledge_base_id=session_data.knowledge_base_id,
        model_name=session_data.model_name or "gpt-3.5-turbo"
    )

    db.add(new_session)
    await db.commit()
    await db.refresh(new_session)

    return new_session


@app.get("/api/v1/chat/sessions", response_model=List[ChatSessionResponse])
async def list_chat_sessions(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(ChatSession)
        .where(ChatSession.user_id == current_user.id)
        .order_by(desc(ChatSession.updated_at))
        .offset(skip)
        .limit(limit)
    )
    sessions = result.scalars().all()
    return list(sessions)


@app.get("/api/v1/chat/sessions/{session_id}", response_model=ChatSessionResponse)
async def get_chat_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权查看此会话")

    return session


@app.put("/api/v1/chat/sessions/{session_id}")
async def update_chat_session(
    session_id: uuid.UUID,
    title: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权修改此会话")

    session.title = title
    await db.commit()
    await db.refresh(session)

    return session


@app.delete("/api/v1/chat/sessions/{session_id}")
async def delete_chat_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权删除此会话")

    await db.delete(session)
    await db.commit()

    return {"success": True, "message": "会话已删除"}


# ========== 聊天消息 ==========
@app.get("/api/v1/chat/sessions/{session_id}/messages", response_model=List[ChatMessageResponse])
async def list_chat_messages(
    session_id: uuid.UUID,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 检查会话权限
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权查看此会话")

    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at)
        .offset(skip)
        .limit(limit)
    )
    messages = result.scalars().all()
    return list(messages)


@app.post("/api/v1/chat/messages", response_model=ChatMessageResponse)
async def create_chat_message(
    message_data: ChatMessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 检查会话权限
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == message_data.session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此会话添加消息")

    new_message = ChatMessage(
        id=uuid.uuid4(),
        session_id=message_data.session_id,
        role=message_data.role,
        content=message_data.content,
        sources=message_data.sources or []
    )

    db.add(new_message)

    # 更新会话时间
    session.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(new_message)

    return new_message


# ========== 问答接口 ==========
@app.post("/api/v1/chat/ask", response_model=ChatResponse)
async def ask_question(
    request: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    问答接口 - 简化版（无RAG功能）
    """
    # 获取或创建会话
    if request.session_id:
        result = await db.execute(
            select(ChatSession).where(ChatSession.id == request.session_id)
        )
        session = result.scalar_one_or_none()

        if not session:
            raise HTTPException(status_code=404, detail="会话不存在")

        if session.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="无权使用此会话")
    else:
        # 创建新会话
        session = ChatSession(
            id=uuid.uuid4(),
            title=request.question[:50] + "..." if len(request.question) > 50 else request.question,
            user_id=current_user.id,
            knowledge_base_id=request.knowledge_base_id,
            model_name=request.model_name or "gpt-3.5-turbo"
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    # 保存用户问题
    user_message = ChatMessage(
        id=uuid.uuid4(),
        session_id=session.id,
        role="user",
        content=request.question,
        sources=[]
    )
    db.add(user_message)

    # 生成模拟回答（实际应调用LLM API）
    answer = f"这是一个模拟回答。您的问题是：{request.question}\n\n（注意：当前未配置OpenAI API，如需真实回答请配置OPENAI_API_KEY环境变量）"

    # 保存助手回答
    assistant_message = ChatMessage(
        id=uuid.uuid4(),
        session_id=session.id,
        role="assistant",
        content=answer,
        sources=[]
    )
    db.add(assistant_message)

    # 更新会话时间
    session.updated_at = datetime.utcnow()

    await db.commit()

    return ChatResponse(
        answer=answer,
        session_id=session.id,
        sources=[]
    )


# ========== 初始化默认用户 ==========
@app.on_event("startup")
async def create_default_user():
    """创建默认管理员用户"""
    async with AsyncSessionLocal() as db:
        try:
            # 检查是否已存在admin用户
            result = await db.execute(select(User).where(User.username == "admin"))
            user = result.scalar_one_or_none()

            if not user:
                # 创建默认管理员
                admin = User(
                    id=uuid.uuid4(),
                    username="admin",
                    email="admin@example.com",
                    hashed_password=get_password_hash("admin123"),
                    full_name="Administrator",
                    is_active=True,
                    is_superuser=True
                )
                db.add(admin)
                await db.commit()
                print("默认管理员用户已创建: admin / admin123")
        except Exception as e:
            print(f"创建默认用户时出错: {e}")
            await db.rollback()


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
