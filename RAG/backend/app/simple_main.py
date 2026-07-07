"""
简化版FastAPI后端 - 确保能正常启动
"""
from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timedelta
from jose import JWTError, jwt
import hashlib
import secrets

# 创建应用
app = FastAPI(
    title="Enterprise RAG System",
    version="1.0.0",
    description="企业级RAG系统 - 简化版"
)

# CORS配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 安全配置
SECRET_KEY = "your-secret-key-minimum-32-characters-long"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# 简单的密码哈希函数
def hash_password(password: str) -> str:
    """使用SHA256哈希密码"""
    salt = secrets.token_hex(16)
    pwdhash = hashlib.sha256((password + salt).encode()).hexdigest()
    return f"{salt}${pwdhash}"

def verify_password(password: str, hashed: str) -> bool:
    """验证密码"""
    try:
        salt, stored_hash = hashed.split("$")
        pwdhash = hashlib.sha256((password + salt).encode()).hexdigest()
        return pwdhash == stored_hash
    except:
        return False

# 模拟数据存储
users_db = {
    "admin": {
        "username": "admin",
        "email": "admin@example.com",
        "hashed_password": hash_password("admin123"),
        "is_superuser": True
    }
}

knowledge_bases = []
chat_sessions = []

# 数据模型
class UserLogin(BaseModel):
    username: str
    password: str

class UserInfo(BaseModel):
    username: str
    email: str
    is_superuser: bool = False

class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserInfo

class KnowledgeBase(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    document_count: int = 0
    created_at: str

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatSession(BaseModel):
    id: str
    title: str
    messages: List[ChatMessage] = []
    created_at: str

# 工具函数
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = users_db.get(username)
    if user is None:
        raise credentials_exception
    return user

# 路由
@app.get("/")
async def root():
    return {
        "name": "Enterprise RAG System",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@app.post("/api/v1/auth/login", response_model=LoginResponse)
async def login(login_data: UserLogin):
    user = users_db.get(login_data.username)
    if not user or not verify_password(login_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    refresh_token_expires = timedelta(days=7)

    access_token = create_access_token(
        data={"sub": user["username"], "type": "access"}, expires_delta=access_token_expires
    )
    refresh_token = create_access_token(
        data={"sub": user["username"], "type": "refresh"}, expires_delta=refresh_token_expires
    )

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": UserInfo(
            username=user["username"],
            email=user["email"],
            is_superuser=user["is_superuser"]
        )
    }

@app.get("/api/v1/auth/me", response_model=UserInfo)
async def get_me(token: str):
    user = await get_current_user(token)
    return UserInfo(
        username=user["username"],
        email=user["email"],
        is_superuser=user["is_superuser"]
    )

@app.post("/api/v1/auth/refresh")
async def refresh_token_endpoint(refresh_token: str):
    """刷新访问令牌"""
    try:
        payload = jwt.decode(refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        token_type = payload.get("type")
        username = payload.get("sub")

        if token_type != "refresh" or not username:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token"
            )

        user = users_db.get(username)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not found"
            )

        # 生成新的token
        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        refresh_token_expires = timedelta(days=7)

        new_access_token = create_access_token(
            data={"sub": username, "type": "access"}, expires_delta=access_token_expires
        )
        new_refresh_token = create_access_token(
            data={"sub": username, "type": "refresh"}, expires_delta=refresh_token_expires
        )

        return {
            "access_token": new_access_token,
            "refresh_token": new_refresh_token,
            "token_type": "bearer",
            "user": UserInfo(
                username=user["username"],
                email=user["email"],
                is_superuser=user["is_superuser"]
            )
        }
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token"
        )

@app.get("/api/v1/knowledge-bases", response_model=List[KnowledgeBase])
async def get_knowledge_bases():
    return knowledge_bases

@app.post("/api/v1/knowledge-bases")
async def create_knowledge_base(name: str, description: Optional[str] = None):
    import uuid
    kb = KnowledgeBase(
        id=str(uuid.uuid4()),
        name=name,
        description=description,
        created_at=datetime.now().isoformat()
    )
    knowledge_bases.append(kb)
    return kb

@app.get("/api/v1/chat/sessions", response_model=List[ChatSession])
async def get_chat_sessions():
    return chat_sessions

@app.post("/api/v1/chat/sessions")
async def create_chat_session(title: str = "新会话"):
    import uuid
    session = ChatSession(
        id=str(uuid.uuid4()),
        title=title,
        created_at=datetime.now().isoformat()
    )
    chat_sessions.append(session)
    return session

@app.post("/api/v1/chat/ask")
async def ask_question(question: str, session_id: Optional[str] = None):
    """简化版问答接口"""
    return {
        "answer": f"这是一个模拟回答。您的问题是：{question}",
        "session_id": session_id or "new-session",
        "sources": []
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
