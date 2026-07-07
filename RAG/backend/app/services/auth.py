"""
认证服务
处理用户认证、授权和令牌管理
"""
from datetime import datetime, timedelta
from typing import Optional, Tuple
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from jose import JWTError

from app.core.config import settings
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
    verify_token_type
)
from app.core.database import get_session
from app.core.logging import get_logger
from app.core.exceptions import AuthenticationError, AuthorizationError
from app.models.user import User, UserStatus
from app.repositories.user import user_repository
from app.schemas.user import LoginRequest, TokenResponse, UserResponse

logger = get_logger(__name__)
security = HTTPBearer()


class AuthService:
    """认证服务"""
    
    async def authenticate_user(
        self,
        db: AsyncSession,
        login_data: LoginRequest
    ) -> Optional[User]:
        """
        验证用户凭据
        
        Args:
            db: 数据库会话
            login_data: 登录请求数据
        
        Returns:
            验证成功的用户对象，失败返回None
        """
        # 尝试通过用户名或邮箱查找用户
        user = await user_repository.get_by_username(db, login_data.username)
        if not user:
            user = await user_repository.get_by_email(db, login_data.username)
        
        if not user:
            logger.warning("User not found", username=login_data.username)
            return None
        
        # 检查用户状态
        if user.status != UserStatus.ACTIVE:
            logger.warning("User account not active", 
                         user_id=user.id, 
                         status=user.status)
            return None
        
        # 验证密码
        if not verify_password(login_data.password, user.hashed_password):
            logger.warning("Invalid password", user_id=user.id)
            return None
        
        # 更新最后登录时间
        await user_repository.update_last_login(db, user.id)
        
        logger.info("User authenticated successfully", user_id=user.id)
        return user
    
    async def login(
        self,
        db: AsyncSession,
        login_data: LoginRequest
    ) -> TokenResponse:
        """
        用户登录
        
        Args:
            db: 数据库会话
            login_data: 登录请求数据
        
        Returns:
            包含访问令牌和刷新令牌的响应
        """
        user = await self.authenticate_user(db, login_data)
        
        if not user:
            raise AuthenticationError("Invalid username or password")
        
        # 生成令牌
        access_token = create_access_token(
            data={"sub": user.id, "username": user.username}
        )
        refresh_token = create_refresh_token(
            data={"sub": user.id}
        )
        
        logger.info("User logged in", user_id=user.id)
        
        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            token_type="bearer",
            expires_in=settings.jwt.access_token_expire_minutes * 60,
            user=UserResponse.model_validate(user)
        )
    
    async def refresh_token(
        self,
        db: AsyncSession,
        refresh_token: str
    ) -> TokenResponse:
        """
        刷新访问令牌
        
        Args:
            db: 数据库会话
            refresh_token: 刷新令牌
        
        Returns:
            新的令牌响应
        """
        try:
            payload = decode_token(refresh_token)
            verify_token_type(payload, "refresh")
            
            user_id = payload.get("sub")
            if not user_id:
                raise AuthenticationError("Invalid token")
            
            user = await user_repository.get_by_id(db, user_id)
            if not user or user.status != UserStatus.ACTIVE:
                raise AuthenticationError("User not found or inactive")
            
            # 生成新的令牌
            new_access_token = create_access_token(
                data={"sub": user.id, "username": user.username}
            )
            new_refresh_token = create_refresh_token(
                data={"sub": user.id}
            )
            
            logger.info("Token refreshed", user_id=user.id)
            
            return TokenResponse(
                access_token=new_access_token,
                refresh_token=new_refresh_token,
                token_type="bearer",
                expires_in=settings.jwt.access_token_expire_minutes * 60,
                user=UserResponse.model_validate(user)
            )
            
        except JWTError as e:
            logger.error("Token refresh failed", error=str(e))
            raise AuthenticationError("Invalid refresh token")
    
    async def get_current_user(
        self,
        db: AsyncSession,
        token: str
    ) -> User:
        """
        获取当前用户
        
        Args:
            db: 数据库会话
            token: JWT令牌
        
        Returns:
            当前用户对象
        """
        try:
            payload = decode_token(token)
            verify_token_type(payload, "access")
            
            user_id = payload.get("sub")
            if not user_id:
                raise AuthenticationError("Invalid token")
            
            user = await user_repository.get_by_id(db, user_id)
            if not user:
                raise AuthenticationError("User not found")
            
            if user.status != UserStatus.ACTIVE:
                raise AuthenticationError("User account is not active")
            
            return user
            
        except JWTError as e:
            logger.error("Token validation failed", error=str(e))
            raise AuthenticationError("Invalid token")
    
    async def change_password(
        self,
        db: AsyncSession,
        user_id: str,
        old_password: str,
        new_password: str
    ) -> bool:
        """
        修改密码
        
        Args:
            db: 数据库会话
            user_id: 用户ID
            old_password: 旧密码
            new_password: 新密码
        
        Returns:
            是否修改成功
        """
        user = await user_repository.get_by_id(db, user_id)
        if not user:
            raise AuthenticationError("User not found")
        
        if not verify_password(old_password, user.hashed_password):
            raise AuthenticationError("Invalid old password")
        
        # 更新密码
        user.hashed_password = get_password_hash(new_password)
        await db.flush()
        
        logger.info("Password changed", user_id=user_id)
        return True


# 服务实例
auth_service = AuthService()


# 依赖函数
async def get_current_user_dependency(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_session)
) -> User:
    """
    FastAPI依赖：获取当前用户
    用于保护需要认证的API端点
    """
    token = credentials.credentials
    return await auth_service.get_current_user(db, token)


async def get_current_active_user(
    current_user: User = Depends(get_current_user_dependency)
) -> User:
    """
    FastAPI依赖：获取当前活跃用户
    确保用户账户处于活跃状态
    """
    if current_user.status != UserStatus.ACTIVE:
        raise AuthorizationError("User account is not active")
    return current_user


async def require_permissions(*permissions: str):
    """
    权限检查装饰器工厂
    
    使用方式:
        @router.get("/admin-only")
        async def admin_endpoint(
            user: User = Depends(require_permissions("admin:access"))
        ):
            pass
    """
    async def check_permissions(
        current_user: User = Depends(get_current_active_user)
    ) -> User:
        for permission in permissions:
            if not current_user.has_permission(permission):
                raise AuthorizationError(
                    f"Permission denied: {permission}",
                    detail={"required_permissions": permissions}
                )
        return current_user
    
    return check_permissions
