"""
用户相关Schema
"""
from typing import Optional, List
from pydantic import BaseModel, Field, EmailStr, validator
from datetime import datetime

from app.schemas.base import TimestampMixin, IDMixin, ResponseBase, PaginatedResponse
from app.models.user import UserStatus


# ============ 用户基础Schema ============

class UserBase(BaseModel):
    """用户基础信息"""
    username: str = Field(..., min_length=3, max_length=50, description="用户名")
    email: EmailStr = Field(..., description="邮箱地址")
    full_name: Optional[str] = Field(default=None, max_length=100, description="全名")
    avatar_url: Optional[str] = Field(default=None, description="头像URL")


class UserCreate(UserBase):
    """用户创建Schema"""
    password: str = Field(..., min_length=8, max_length=100, description="密码")
    
    @validator("password")
    def validate_password(cls, v):
        if not any(c.isupper() for c in v):
            raise ValueError("密码必须包含至少一个大写字母")
        if not any(c.islower() for c in v):
            raise ValueError("密码必须包含至少一个小写字母")
        if not any(c.isdigit() for c in v):
            raise ValueError("密码必须包含至少一个数字")
        return v


class UserUpdate(BaseModel):
    """用户更新Schema"""
    full_name: Optional[str] = Field(default=None, max_length=100)
    avatar_url: Optional[str] = Field(default=None)
    email: Optional[EmailStr] = Field(default=None)


class UserPasswordUpdate(BaseModel):
    """密码更新Schema"""
    old_password: str = Field(..., description="旧密码")
    new_password: str = Field(..., min_length=8, description="新密码")
    
    @validator("new_password")
    def validate_new_password(cls, v):
        if not any(c.isupper() for c in v):
            raise ValueError("密码必须包含至少一个大写字母")
        if not any(c.islower() for c in v):
            raise ValueError("密码必须包含至少一个小写字母")
        if not any(c.isdigit() for c in v):
            raise ValueError("密码必须包含至少一个数字")
        return v


class UserResponse(UserBase, IDMixin, TimestampMixin):
    """用户响应Schema"""
    status: UserStatus = Field(description="用户状态")
    is_superuser: bool = Field(description="是否为超级用户")
    last_login: Optional[datetime] = Field(default=None, description="最后登录时间")
    roles: List["RoleResponse"] = Field(default_factory=list, description="角色列表")
    
    class Config:
        from_attributes = True


# ============ 角色Schema ============

class RoleBase(BaseModel):
    """角色基础信息"""
    name: str = Field(..., max_length=50, description="角色名称")
    description: Optional[str] = Field(default=None, description="角色描述")


class RoleCreate(RoleBase):
    """角色创建Schema"""
    permission_ids: List[str] = Field(default_factory=list, description="权限ID列表")


class RoleUpdate(BaseModel):
    """角色更新Schema"""
    name: Optional[str] = Field(default=None, max_length=50)
    description: Optional[str] = Field(default=None)
    permission_ids: Optional[List[str]] = Field(default=None)


class RoleResponse(RoleBase, IDMixin, TimestampMixin):
    """角色响应Schema"""
    permissions: List["PermissionResponse"] = Field(default_factory=list)
    
    class Config:
        from_attributes = True


# ============ 权限Schema ============

class PermissionBase(BaseModel):
    """权限基础信息"""
    code: str = Field(..., max_length=100, description="权限代码")
    name: str = Field(..., max_length=100, description="权限名称")
    description: Optional[str] = Field(default=None, description="权限描述")
    resource_type: Optional[str] = Field(default=None, max_length=50, description="资源类型")
    action: Optional[str] = Field(default=None, max_length=50, description="操作类型")


class PermissionResponse(PermissionBase, IDMixin):
    """权限响应Schema"""
    
    class Config:
        from_attributes = True


# ============ 认证Schema ============

class LoginRequest(BaseModel):
    """登录请求Schema"""
    username: str = Field(..., description="用户名或邮箱")
    password: str = Field(..., description="密码")


class TokenResponse(ResponseBase):
    """令牌响应Schema"""
    access_token: str = Field(description="访问令牌")
    refresh_token: str = Field(description="刷新令牌")
    token_type: str = Field(default="bearer", description="令牌类型")
    expires_in: int = Field(description="过期时间（秒）")
    user: UserResponse = Field(description="用户信息")


class RefreshTokenRequest(BaseModel):
    """刷新令牌请求Schema"""
    refresh_token: str = Field(..., description="刷新令牌")


class ChangePasswordRequest(BaseModel):
    """修改密码请求Schema"""
    old_password: str = Field(..., description="旧密码")
    new_password: str = Field(..., min_length=8, description="新密码")


# ============ 用户列表响应 ============

class UserListResponse(PaginatedResponse[UserResponse]):
    """用户列表响应"""
    pass


class RoleListResponse(PaginatedResponse[RoleResponse]):
    """角色列表响应"""
    pass


# 解决循环引用
UserResponse.model_rebuild()
RoleResponse.model_rebuild()
