"""
FastAPI应用入口
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import init_database, close_database, create_tables
from app.core.logging import configure_logging, get_logger
from app.core.exceptions import setup_exception_handlers
from app.api.v1 import api_router

# 配置日志
configure_logging()
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    应用生命周期管理
    处理启动和关闭事件
    """
    # 启动事件
    logger.info(f"Starting {settings.app_name} v{settings.app_version}")
    
    try:
        # 初始化数据库
        await init_database()
        logger.info("Database initialized")
        
        # 创建数据库表
        await create_tables()
        logger.info("Database tables created")
        
    except Exception as e:
        logger.error("Failed to initialize application", error=str(e))
        # 不抛出异常，允许应用继续启动
    
    yield
    
    # 关闭事件
    logger.info("Shutting down application")
    
    try:
        await close_database()
        logger.info("Database connection closed")
    except Exception as e:
        logger.error("Error during shutdown", error=str(e))


def create_application() -> FastAPI:
    """
    创建FastAPI应用实例
    """
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="企业级RAG（检索增强生成）系统",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan
    )
    
    # 配置CORS - 允许前端访问
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    # 配置GZip压缩
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    
    # 设置异常处理器
    setup_exception_handlers(app)
    
    # 注册API路由
    app.include_router(api_router, prefix="/api")
    
    # 健康检查端点
    @app.get("/health", tags=["Health"])
    async def health_check():
        """健康检查"""
        return JSONResponse(
            content={
                "status": "healthy",
                "version": settings.app_version,
                "environment": settings.environment
            }
        )
    
    # 根路径
    @app.get("/", tags=["Root"])
    async def root():
        """根路径"""
        return JSONResponse(
            content={
                "name": settings.app_name,
                "version": settings.app_version,
                "docs": "/docs",
                "health": "/health"
            }
        )
    
    return app


# 创建应用实例
app = create_application()


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.is_development,
        workers=1
    )
