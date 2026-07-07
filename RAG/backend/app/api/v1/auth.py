"""
认证API路由
处理登录、注册、令牌刷新等
"""
from fastapi import APIRouter, Depends, status
from fastapi.security import HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.logging import get_logger
from app.schemas.user import (
    LoginRequest,
    TokenResponse,
    RefreshTokenRequest,
    ChangePasswordRequest,
    ResponseBase,
    UserResponse
)
from app.services.auth import auth_service
from app.api.deps import get_current_active_user
from app.models.user import User

logger = get_logger(__name__)
router = APIRouter()
security = HTTPBearer()


@router.post("/login", response_model=TokenResponse)
async def login(
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_session)
):
    """
    用户登录
    
    - **username**: 用户名或邮箱
    - **password**: 密码
    """
    return await auth_service.login(db, login_data)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    refresh_data: RefreshTokenRequest,
    db: AsyncSession = Depends(get_session)
):
    """
    刷新访问令牌
    
    - **refresh_token**: 刷新令牌
    """
    return await auth_service.refresh_token(db, refresh_data.refresh_token)


@router.post("/logout", response_model=ResponseBase)
async def logout(
    current_user: User = Depends(get_current_active_user)
):
    """
    用户登出
    
    使当前令牌失效（需要在客户端清除令牌）
    """
    logger.info("User logged out", user_id=current_user.id)
    return ResponseBase(message="Logged out successfully")


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_active_user)
):
    """
    获取当前用户信息
    """
    return UserResponse.model_validate(current_user)


@router.post("/change-password", response_model=ResponseBase)
async def change_password(
    password_data: ChangePasswordRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_session)
):
    """
    修改密码
    
    - **old_password**: 旧密码
    - **new_password**: 新密码（至少8位，包含大小写字母和数字）
    """
    await auth_service.change_password(
        db,
        current_user.id,
        password_data.old_password,
        password_data.new_password
    )
    
    return ResponseBase(message="Password changed successfully")
