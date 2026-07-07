"""
用户仓库类
"""
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import joinedload

from app.models.user import User, Role, Permission
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    """用户仓库"""
    
    def __init__(self):
        super().__init__(User)
    
    async def get_by_username(
        self,
        db: AsyncSession,
        username: str
    ) -> Optional[User]:
        """根据用户名获取用户"""
        result = await db.execute(
            select(User)
            .where(User.username == username)
            .options(
                joinedload(User.roles).joinedload(Role.permissions)
            )
        )
        return result.scalar_one_or_none()
    
    async def get_by_email(
        self,
        db: AsyncSession,
        email: str
    ) -> Optional[User]:
        """根据邮箱获取用户"""
        result = await db.execute(
            select(User)
            .where(User.email == email)
            .options(
                joinedload(User.roles).joinedload(Role.permissions)
            )
        )
        return result.scalar_one_or_none()
    
    async def get_active_users(
        self,
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100
    ) -> List[User]:
        """获取活跃用户列表"""
        from app.models.user import UserStatus
        result = await db.execute(
            select(User)
            .where(User.status == UserStatus.ACTIVE)
            .offset(skip)
            .limit(limit)
        )
        return result.scalars().all()
    
    async def update_last_login(
        self,
        db: AsyncSession,
        user_id: str
    ) -> None:
        """更新最后登录时间"""
        from datetime import datetime
        await db.execute(
            select(User)
            .where(User.id == user_id)
        )
        user = await self.get_by_id(db, user_id)
        if user:
            user.last_login = datetime.utcnow()
            await db.flush()


class RoleRepository(BaseRepository[Role]):
    """角色仓库"""
    
    def __init__(self):
        super().__init__(Role)
    
    async def get_by_name(
        self,
        db: AsyncSession,
        name: str
    ) -> Optional[Role]:
        """根据名称获取角色"""
        result = await db.execute(
            select(Role)
            .where(Role.name == name)
            .options(joinedload(Role.permissions))
        )
        return result.scalar_one_or_none()
    
    async def get_all_with_permissions(
        self,
        db: AsyncSession
    ) -> List[Role]:
        """获取所有角色及其权限"""
        result = await db.execute(
            select(Role).options(joinedload(Role.permissions))
        )
        return result.scalars().unique().all()


class PermissionRepository(BaseRepository[Permission]):
    """权限仓库"""
    
    def __init__(self):
        super().__init__(Permission)
    
    async def get_by_code(
        self,
        db: AsyncSession,
        code: str
    ) -> Optional[Permission]:
        """根据代码获取权限"""
        result = await db.execute(
            select(Permission).where(Permission.code == code)
        )
        return result.scalar_one_or_none()
    
    async def get_by_resource_type(
        self,
        db: AsyncSession,
        resource_type: str
    ) -> List[Permission]:
        """根据资源类型获取权限"""
        result = await db.execute(
            select(Permission).where(Permission.resource_type == resource_type)
        )
        return result.scalars().all()


# 仓库实例
user_repository = UserRepository()
role_repository = RoleRepository()
permission_repository = PermissionRepository()
