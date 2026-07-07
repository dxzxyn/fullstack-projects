"""
数据库连接管理模块
支持异步SQLAlchemy和连接池管理
"""
from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
    AsyncEngine
)
from sqlalchemy.orm import declarative_base
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

# 声明基类 - SQLAlchemy 2.0兼容
Base = declarative_base()

# 全局引擎和会话工厂
_engine: AsyncEngine = None
_async_session_maker: async_sessionmaker = None


async def init_database() -> None:
    """
    初始化数据库连接
    创建引擎和会话工厂
    """
    global _engine, _async_session_maker
    
    try:
        # 创建异步引擎
        _engine = create_async_engine(
            settings.database.url,
            pool_size=settings.database.pool_size,
            max_overflow=settings.database.max_overflow,
            pool_pre_ping=settings.database.pool_pre_ping,
            echo=settings.database.echo,
            future=True,
        )
        
        # 创建会话工厂
        _async_session_maker = async_sessionmaker(
            _engine,
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )
        
        logger.info(
            "Database initialized",
            pool_size=settings.database.pool_size,
            max_overflow=settings.database.max_overflow
        )
    except Exception as e:
        logger.error("Failed to initialize database", error=str(e))
        raise


async def close_database() -> None:
    """关闭数据库连接"""
    global _engine
    
    if _engine:
        await _engine.dispose()
        logger.info("Database connection closed")


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """
    获取数据库会话
    用于FastAPI依赖注入
    """
    if not _async_session_maker:
        raise RuntimeError("Database not initialized. Call init_database() first.")
    
    async with _async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def create_tables() -> None:
    """创建所有数据库表"""
    if not _engine:
        raise RuntimeError("Database not initialized")
    
    try:
        async with _engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            logger.info("Database tables created")
    except Exception as e:
        logger.error("Failed to create tables", error=str(e))
        # 不抛出异常，允许应用继续启动


async def drop_tables() -> None:
    """删除所有数据库表（仅用于测试）"""
    if not _engine:
        raise RuntimeError("Database not initialized")
    
    async with _engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        logger.info("Database tables dropped")
