"""
FastAPI主应用 - 适配现有PostgreSQL表结构
"""
from fastapi import FastAPI, HTTPException, Depends, status, Request, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional, List
import shutil
import uuid
from jose import JWTError, jwt
from passlib.context import CryptContext
from dotenv import load_dotenv
import os
import json
import asyncio
from pathlib import Path

# 加载环境变量 - 从backend目录加载.env文件
env_path = Path(__file__).parent.parent / ".env"
print(f"Loading .env from: {env_path}")
print(f"File exists: {env_path.exists()}")
load_dotenv(dotenv_path=env_path, override=True)

# 调试：打印OpenAI API密钥
_openai_key = os.getenv("OPENAI_API_KEY", "")
print(f"OPENAI_API_KEY after load: {_openai_key[:30]}..." if _openai_key else "OPENAI_API_KEY is EMPTY after load")

from app.db.database import init_db, close_db, get_db, AsyncSessionLocal
from app.db.models_existing import User, KnowledgeBase, Document, ChatSession, ChatMessage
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


async def get_current_user_optional_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db)
):
    """支持从header或query参数获取token（用于SSE）"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        # 优先从header获取，如果没有则从query参数获取
        token = credentials.credentials
        if not token:
            token = request.query_params.get("token")
        if not token:
            raise credentials_exception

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


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    print("数据库已初始化")
    yield
    await close_db()
    print("数据库连接已关闭")


app = FastAPI(
    title="Enterprise RAG System",
    version="1.0.0",
    description="企业级RAG系统 - PostgreSQL版",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=3600,
)


@app.get("/")
async def root():
    return {"name": "Enterprise RAG System", "version": "1.0.0", "status": "running"}


@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}


# ========== 认证接口 ==========
@app.post("/api/v1/auth/login", response_model=TokenWithUser)
async def login(login_data: LoginRequest, db: AsyncSession = Depends(get_db)):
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
    if not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="权限不足")

    result = await db.execute(select(User).where(User.username == user_data.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="用户名已存在")

    result = await db.execute(select(User).where(User.email == user_data.email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="邮箱已存在")

    new_user = User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        created_at=datetime.utcnow()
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
        name=kb_data.name,
        description=kb_data.description,
        owner_id=current_user.id,
        is_public=kb_data.is_public,
        document_count=0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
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
    # 获取所有知识库，然后在Python层面过滤
    # 因为owner_id和is_public是模型属性而非数据库列
    result = await db.execute(
        select(KnowledgeBase)
        .offset(skip)
        .limit(limit)
    )
    kbs = result.scalars().all()
    
    # 过滤：只返回当前用户的或公开的
    filtered_kbs = [
        kb for kb in kbs 
        if kb.owner_id == current_user.id or kb.is_public
    ]
    return filtered_kbs


@app.get("/api/v1/knowledge-bases/{kb_id}", response_model=KnowledgeBaseResponse)
async def get_knowledge_base(
    kb_id: int,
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
    kb_id: int,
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

    if kb_data.name is not None:
        kb.name = kb_data.name
    if kb_data.description is not None:
        kb.description = kb_data.description
    if kb_data.is_public is not None:
        kb.is_public = kb_data.is_public

    kb.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(kb)

    return kb


@app.delete("/api/v1/knowledge-bases/{kb_id}")
async def delete_knowledge_base(
    kb_id: int,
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
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc_data.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")

    if kb.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此知识库添加文档")

    new_doc = Document(
        filename=doc_data.filename,
        original_filename=doc_data.original_filename,
        file_path=doc_data.file_path,
        file_type=doc_data.file_type,
        file_size=doc_data.file_size,
        knowledge_base_id=doc_data.knowledge_base_id,
        status="pending",
        chunk_count=0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )

    db.add(new_doc)
    kb.document_count += 1

    await db.commit()
    await db.refresh(new_doc)

    return new_doc


@app.post("/api/v1/documents/upload")
async def upload_document(
    knowledge_base_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """上传文档到指定知识库"""
    # 检查知识库是否存在且属于当前用户
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id)
    )
    kb = result.scalar_one_or_none()
    
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")
    
    if kb.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此知识库上传文档")
    
    # 获取上传目录
    upload_dir = os.getenv("UPLOAD_DIR", "uploads")
    kb_upload_dir = os.path.join(upload_dir, f"kb_{knowledge_base_id}")
    
    # 创建目录
    os.makedirs(kb_upload_dir, exist_ok=True)
    
    # 生成唯一文件名
    file_ext = os.path.splitext(file.filename)[1] if file.filename else ""
    unique_filename = f"{uuid.uuid4().hex}{file_ext}"
    file_path = os.path.join(kb_upload_dir, unique_filename)
    
    # 保存文件
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    # 获取文件大小
    file_size = os.path.getsize(file_path)
    
    # 确定文件类型
    file_type = file_ext.lstrip(".").lower() if file_ext else "unknown"
    
    # 创建文档记录
    new_doc = Document(
        filename=unique_filename,
        original_filename=file.filename or "unknown",
        file_path=file_path,
        file_type=file_type,
        file_size=file_size,
        knowledge_base_id=knowledge_base_id,
        status="uploaded",  # 上传成功，等待处理
        chunk_count=0,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    db.add(new_doc)
    kb.document_count += 1
    
    await db.commit()
    await db.refresh(new_doc)
    
    return {
        "id": new_doc.id,
        "filename": new_doc.filename,
        "original_filename": new_doc.original_filename,
        "file_type": new_doc.file_type,
        "file_size": new_doc.file_size,
        "status": new_doc.status,
        "knowledge_base_id": new_doc.knowledge_base_id,
        "created_at": new_doc.created_at.isoformat() if new_doc.created_at else None
    }


@app.post("/api/v1/documents/batch-upload")
async def batch_upload_documents(
    knowledge_base_id: int,
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """批量上传文档到指定知识库"""
    # 检查知识库是否存在且属于当前用户
    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == knowledge_base_id)
    )
    kb = result.scalar_one_or_none()
    
    if not kb:
        raise HTTPException(status_code=404, detail="知识库不存在")
    
    if kb.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此知识库上传文档")
    
    # 获取上传目录
    upload_dir = os.getenv("UPLOAD_DIR", "uploads")
    kb_upload_dir = os.path.join(upload_dir, f"kb_{knowledge_base_id}")
    
    # 创建目录
    os.makedirs(kb_upload_dir, exist_ok=True)
    
    results = []
    success_count = 0
    failed_count = 0
    
    for file in files:
        try:
            # 生成唯一文件名
            file_ext = os.path.splitext(file.filename)[1] if file.filename else ""
            unique_filename = f"{uuid.uuid4().hex}{file_ext}"
            file_path = os.path.join(kb_upload_dir, unique_filename)
            
            # 保存文件
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            
            # 获取文件大小
            file_size = os.path.getsize(file_path)
            
            # 确定文件类型
            file_type = file_ext.lstrip(".").lower() if file_ext else "unknown"
            
            # 创建文档记录
            new_doc = Document(
                filename=unique_filename,
                original_filename=file.filename or "unknown",
                file_path=file_path,
                file_type=file_type,
                file_size=file_size,
                knowledge_base_id=knowledge_base_id,
                status="uploaded",
                chunk_count=0,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )
            
            db.add(new_doc)
            success_count += 1
            
            results.append({
                "id": None,  # ID会在commit后获取
                "filename": unique_filename,
                "original_filename": file.filename,
                "status": "success"
            })
            
        except Exception as e:
            failed_count += 1
            results.append({
                "filename": file.filename,
                "status": "failed",
                "error": str(e)
            })
    
    kb.document_count += success_count
    await db.commit()
    
    # 刷新获取ID
    for i, result_item in enumerate(results):
        if result_item["status"] == "success":
            await db.refresh(result_item)
    
    return {
        "total_files": len(files),
        "success_count": success_count,
        "failed_count": failed_count,
        "results": results
    }


@app.get("/api/v1/documents", response_model=List[DocumentResponse])
async def list_documents(
    knowledge_base_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = select(Document)

    if knowledge_base_id:
        query = query.where(Document.knowledge_base_id == knowledge_base_id)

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
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if kb and kb.owner_id != current_user.id and not kb.is_public:
        raise HTTPException(status_code=403, detail="无权查看此文档")

    return doc


@app.delete("/api/v1/documents/{doc_id}")
async def delete_document(
    doc_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=404, detail="文档不存在")

    result = await db.execute(
        select(KnowledgeBase).where(KnowledgeBase.id == doc.knowledge_base_id)
    )
    kb = result.scalar_one_or_none()

    if kb and kb.owner_id != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="无权删除此文档")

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
        title=session_data.title or "新会话",
        user_id=current_user.id,
        knowledge_base_id=session_data.knowledge_base_id,
        model_name=session_data.model_name or "gpt-3.5-turbo",
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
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
    session_id: int,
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


@app.delete("/api/v1/chat/sessions/{session_id}")
async def delete_chat_session(
    session_id: int,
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
    session_id: int,
    skip: int = 0,
    limit: int = 100,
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
    result = await db.execute(
        select(ChatSession).where(ChatSession.id == message_data.session_id)
    )
    session = result.scalar_one_or_none()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if session.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="无权向此会话添加消息")

    new_message = ChatMessage(
        session_id=message_data.session_id,
        role=message_data.role,
        content=message_data.content,
        sources=message_data.sources or [],
        created_at=datetime.utcnow()
    )

    db.add(new_message)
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
        session = ChatSession(
            title=request.question[:50] + "..." if len(request.question) > 50 else request.question,
            user_id=current_user.id,
            knowledge_base_id=request.knowledge_base_id,
            model_name=request.model_name or "gpt-3.5-turbo",
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)

    user_message = ChatMessage(
        session_id=session.id,
        role="user",
        content=request.question,
        sources=[],
        created_at=datetime.utcnow()
    )
    db.add(user_message)

    answer = f"这是一个模拟回答。您的问题是：{request.question}\n\n（注意：当前未配置OpenAI API，如需真实回答请配置OPENAI_API_KEY环境变量）"

    assistant_message = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=answer,
        sources=[],
        created_at=datetime.utcnow()
    )
    db.add(assistant_message)

    session.updated_at = datetime.utcnow()

    await db.commit()

    return ChatResponse(
        answer=answer,
        session_id=session.id,
        sources=[]
    )


@app.get("/api/v1/chat/ask/stream")
async def ask_question_stream(
    request: Request,
    question: str,
    session_id: Optional[int] = None,
    knowledge_base_id: Optional[int] = None,
    model_name: Optional[str] = None,
    token: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    # 从query参数获取token并验证用户
    print(f"Received token: {token[:20]}..." if token else "No token provided")
    
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
    )
    try:
        if not token:
            print("Token is empty")
            raise credentials_exception
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print(f"Token payload: {payload}")
        username: str = payload.get("sub")
        if username is None:
            print("No username in token")
            raise credentials_exception
    except jwt.ExpiredSignatureError:
        print("Token expired")
        raise credentials_exception
    except JWTError as e:
        print(f"JWT Error: {e}")
        raise credentials_exception

    result = await db.execute(select(User).where(User.username == username))
    current_user = result.scalar_one_or_none()
    if current_user is None:
        print(f"User not found: {username}")
        raise credentials_exception
    
    print(f"Authenticated user: {username}")
    """流式问答接口（SSE）"""
    async def event_generator():
        session = None
        answer = ""
        try:
            # 查找或创建会话
            if session_id:
                result = await db.execute(
                    select(ChatSession).where(ChatSession.id == session_id)
                )
                session = result.scalar_one_or_none()
                if not session:
                    yield f"data: {json.dumps({'type': 'error', 'data': {'message': '会话不存在'}})}\n\n"
                    return
                if session.user_id != current_user.id:
                    yield f"data: {json.dumps({'type': 'error', 'data': {'message': '无权使用此会话'}})}\n\n"
                    return
            else:
                session = ChatSession(
                    title=question[:50] + "..." if len(question) > 50 else question,
                    user_id=current_user.id,
                    knowledge_base_id=knowledge_base_id,
                    model_name=model_name or "gpt-3.5-turbo",
                    created_at=datetime.utcnow(),
                    updated_at=datetime.utcnow()
                )
                db.add(session)
                await db.commit()
                await db.refresh(session)
                yield f"data: {json.dumps({'type': 'session', 'data': {'session_id': session.id}})}\n\n"
            
            # 保存用户消息
            user_message = ChatMessage(
                session_id=session.id,
                role="user",
                content=question,
                sources=[],
                created_at=datetime.utcnow()
            )
            db.add(user_message)
            await db.commit()
            
            # 检查是否有OpenAI API密钥
            openai_api_key = os.getenv("OPENAI_API_KEY", "")
            print(f"DEBUG: OPENAI_API_KEY loaded: {openai_api_key[:20]}..." if openai_api_key else "DEBUG: OPENAI_API_KEY is empty")

            if openai_api_key and openai_api_key.startswith("sk-"):
                # 使用真实LLM API（阿里云通义千问）
                print(f"DEBUG: Using LLM API with model: {os.getenv('OPENAI_MODEL', 'gpt-3.5-turbo')}")
                answer = ""
                
                try:
                    from openai import AsyncOpenAI
                    import httpx
                    
                    # 创建自定义 httpx 客户端，设置超时
                    timeout = httpx.Timeout(60.0, connect=10.0)
                    http_client = httpx.AsyncClient(timeout=timeout)
                    
                    # 获取base_url
                    base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
                    print(f"DEBUG: Using base_url: {base_url}")
                    
                    client = AsyncOpenAI(
                        api_key=openai_api_key,
                        http_client=http_client,
                        base_url=base_url
                    )
                    
                    # 构建消息
                    messages = [{"role": "user", "content": question}]
                    print(f"DEBUG: Sending request to LLM with question: {question[:50]}...")
                    
                    # 流式调用大模型（支持OpenAI兼容API）
                    stream = await client.chat.completions.create(
                        model=os.getenv("OPENAI_MODEL", "gpt-3.5-turbo"),
                        messages=messages,
                        stream=True,
                        max_tokens=int(os.getenv("OPENAI_MAX_TOKENS", "2000")),
                        temperature=float(os.getenv("OPENAI_TEMPERATURE", "0.7"))
                    )
                    
                    print(f"DEBUG: LLM stream started")
                    chunk_count = 0
                    async for chunk in stream:
                        try:
                            # 尝试兼容多种响应格式
                            if hasattr(chunk, 'choices') and chunk.choices:
                                if hasattr(chunk.choices[0], 'delta') and chunk.choices[0].delta:
                                    content = chunk.choices[0].delta.content
                                    if content:
                                        answer += content
                                        chunk_count += 1
                                        yield f"data: {json.dumps({'type': 'content', 'data': {'content': content}})}\n\n"
                        except Exception as chunk_e:
                            print(f"DEBUG: Chunk parse error: {str(chunk_e)}")
                            continue  # 跳过解析失败的chunk，继续处理下一个
                    
                    print(f"DEBUG: LLM stream completed, received {chunk_count} chunks")
                    await http_client.aclose()
                    
                except Exception as e:
                    print(f"DEBUG: LLM API error: {str(e)}")
                    # API调用失败，如果已有部分回答则保留，否则使用备用回答
                    if not answer:
                        answer = f"LLM API调用失败: {str(e)}"
                
                # 发送完成信号（无论成功还是部分失败）
                yield f"data: {json.dumps({'type': 'complete', 'data': {}})}\n\n"
                
            else:
                # 模拟流式回答
                answer = f"这是一个模拟回答。您的问题是：{question}\n\n（注意：当前未配置LLM API，如需真实回答请配置OPENAI_API_KEY环境变量）"

                # 逐字返回 - 只发送新增的字符
                for i, char in enumerate(answer):
                    yield f"data: {json.dumps({'type': 'content', 'data': {'content': char}})}\n\n"
                    await asyncio.sleep(0.01)  # 小延迟模拟流式效果
                
                # 发送完成信号
                yield f"data: {json.dumps({'type': 'complete', 'data': {}})}\n\n"
            
            # 保存助手消息
            assistant_message = ChatMessage(
                session_id=session.id,
                role="assistant",
                content=answer,
                sources=[],
                created_at=datetime.utcnow()
            )
            db.add(assistant_message)
            session.updated_at = datetime.utcnow()
            await db.commit()
            
        except asyncio.CancelledError:
            # 客户端断开连接
            print("DEBUG: Client disconnected, cancelling stream")
            raise  # 重新抛出，让StreamingResponse处理
        except Exception as e:
            print(f"DEBUG: Stream error: {str(e)}")
            yield f"data: {json.dumps({'type': 'error', 'data': {'message': f'服务器错误: {str(e)}'}})}\n\n"
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )


@app.on_event("startup")
async def create_default_user():
    """创建默认管理员用户"""
    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(User).where(User.username == "admin"))
            user = result.scalar_one_or_none()

            if not user:
                admin = User(
                    username="admin",
                    email="admin@example.com",
                    hashed_password=get_password_hash("admin123"),
                    created_at=datetime.utcnow()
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
