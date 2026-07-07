"""
API依赖模块
包含FastAPI依赖注入函数
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.exceptions import AuthenticationError, AuthorizationError
from app.models.user import User
from app.services.auth import auth_service

# 安全方案
security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_session)
) -> User:
    """
    获取当前认证用户
    
    使用方式:
        @router.get("/protected")
        async def protected_endpoint(
            current_user: User = Depends(get_current_user)
        ):
            pass
    """
    token = credentials.credentials
    return await auth_service.get_current_user(db, token)


async def get_current_active_user(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    获取当前活跃用户
    确保用户账户处于活跃状态
    """
    from app.models.user import UserStatus
    if current_user.status != UserStatus.ACTIVE:
        raise AuthorizationError("User account is not active")
    return current_user


class PermissionChecker:
    """
    权限检查类
    
    使用方式:
        @router.get("/admin-only")
        async def admin_endpoint(
            user: User = Depends(PermissionChecker("admin:access", "user:manage"))
        ):
            pass
    """
    
    def __init__(self, *required_permissions: str):
        self.required_permissions = required_permissions
    
    async def __call__(
        self,
        current_user: User = Depends(get_current_active_user)
    ) -> User:
        for permission in self.required_permissions:
            if not current_user.has_permission(permission):
                raise AuthorizationError(
                    f"Permission denied: {permission}",
                    detail={"required_permissions": list(self.required_permissions)}
                )
        return current_user


class RoleChecker:
    """
    角色检查类
    
    使用方式:
        @router.get("/admin-only")
        async def admin_endpoint(
            user: User = Depends(RoleChecker("admin", "superuser"))
        ):
            pass
    """
    
    def __init__(self, *required_roles: str):
        self.required_roles = required_roles
    
    async def __call__(
        self,
        current_user: User = Depends(get_current_active_user)
    ) -> User:
        if current_user.is_superuser:
            return current_user
        
        for role in self.required_roles:
            if current_user.has_role(role):
                return current_user
        
        raise AuthorizationError(
            "Insufficient role permissions",
            detail={"required_roles": list(self.required_roles)}
        )


# 常用权限检查依赖
require_admin = RoleChecker("admin")
require_superuser = RoleChecker("superuser")
