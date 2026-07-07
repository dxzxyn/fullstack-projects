"""
用户管理API路由
"""
from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_session
from app.core.logging import get_logger
from app.core.exceptions import NotFoundError, BusinessLogicError
from app.core.security import get_password_hash
from app.models.user import User, Role, Permission, UserStatus
from app.repositories.user import user_repository, role_repository, permission_repository
from app.schemas.user import (
    UserCreate,
    UserUpdate,
    UserResponse,
    UserListResponse,
    RoleCreate,
    RoleUpdate,
    RoleResponse,
    RoleListResponse,
    PermissionResponse,
    ResponseBase,
    PaginationParams
)
from app.api.deps import get_current_active_user, require_admin, require_superuser

logger = get_logger(__name__)
router = APIRouter()


@router.get("", response_model=UserListResponse)
async def list_users(
    pagination: PaginationParams = Depends(),
    status: UserStatus = Query(None, description="按状态筛选"),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取用户列表（管理员）
    """
    filters = {}
    if status:
        filters["status"] = status
    
    total = await user_repository.count(db, filters)
    users = await user_repository.get_multi(
        db,
        skip=pagination.offset,
        limit=pagination.page_size,
        filters=filters,
        order_by="created_at",
        desc=True
    )
    
    from app.schemas.base import PaginationInfo
    return UserListResponse(
        data=[UserResponse.model_validate(u) for u in users],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_data: UserCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    创建用户（管理员）
    """
    # 检查用户名是否已存在
    existing = await user_repository.get_by_username(db, user_data.username)
    if existing:
        raise BusinessLogicError("Username already exists")
    
    # 检查邮箱是否已存在
    existing = await user_repository.get_by_email(db, user_data.email)
    if existing:
        raise BusinessLogicError("Email already exists")
    
    # 创建用户
    user_dict = user_data.model_dump()
    user_dict["hashed_password"] = get_password_hash(user_dict.pop("password"))
    
    user = await user_repository.create(db, user_dict)
    
    logger.info("User created", user_id=user.id, created_by=current_user.id)
    
    return UserResponse.model_validate(user)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(
    user_id: str,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取用户详情（管理员）
    """
    user = await user_repository.get_by_id(db, user_id)
    if not user:
        raise NotFoundError("User not found")
    
    return UserResponse.model_validate(user)


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    user_data: UserUpdate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    更新用户信息（管理员）
    """
    user = await user_repository.get_by_id(db, user_id)
    if not user:
        raise NotFoundError("User not found")
    
    update_dict = user_data.model_dump(exclude_unset=True)
    user = await user_repository.update(db, user, update_dict)
    
    logger.info("User updated", user_id=user_id, updated_by=current_user.id)
    
    return UserResponse.model_validate(user)


@router.delete("/{user_id}", response_model=ResponseBase)
async def delete_user(
    user_id: str,
    current_user: User = Depends(require_superuser),
    db: AsyncSession = Depends(get_session)
):
    """
    删除用户（超级管理员）
    """
    if user_id == current_user.id:
        raise BusinessLogicError("Cannot delete yourself")
    
    user = await user_repository.get_by_id(db, user_id)
    if not user:
        raise NotFoundError("User not found")
    
    await user_repository.delete(db, user_id)
    
    logger.info("User deleted", user_id=user_id, deleted_by=current_user.id)
    
    return ResponseBase(message="User deleted successfully")


# ============ 角色管理 ============

@router.get("/roles", response_model=RoleListResponse)
async def list_roles(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取角色列表（管理员）
    """
    total = await role_repository.count(db)
    roles = await role_repository.get_multi(
        db,
        skip=pagination.offset,
        limit=pagination.page_size
    )
    
    from app.schemas.base import PaginationInfo
    return RoleListResponse(
        data=[RoleResponse.model_validate(r) for r in roles],
        pagination=PaginationInfo(
            page=pagination.page,
            page_size=pagination.page_size,
            total=total,
            total_pages=(total + pagination.page_size - 1) // pagination.page_size,
            has_next=pagination.page * pagination.page_size < total,
            has_prev=pagination.page > 1
        )
    )


@router.post("/roles", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
async def create_role(
    role_data: RoleCreate,
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    创建角色（管理员）
    """
    # 检查角色名是否已存在
    existing = await role_repository.get_by_name(db, role_data.name)
    if existing:
        raise BusinessLogicError("Role name already exists")
    
    # 创建角色
    role_dict = role_data.model_dump(exclude={"permission_ids"})
    role = await role_repository.create(db, role_dict)
    
    # 关联权限
    if role_data.permission_ids:
        permissions = await db.execute(
            select(Permission).where(Permission.id.in_(role_data.permission_ids))
        )
        role.permissions = permissions.scalars().all()
        await db.flush()
    
    logger.info("Role created", role_id=role.id, created_by=current_user.id)
    
    return RoleResponse.model_validate(role)


@router.get("/permissions", response_model=List[PermissionResponse])
async def list_permissions(
    current_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_session)
):
    """
    获取权限列表（管理员）
    """
    permissions = await permission_repository.get_multi(db)
    return [PermissionResponse.model_validate(p) for p in permissions]
