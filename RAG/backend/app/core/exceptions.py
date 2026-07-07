"""
全局异常处理模块
定义自定义异常和全局异常处理器
"""
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from sqlalchemy.exc import SQLAlchemyError
from typing import Any, Dict

from app.core.logging import get_logger

logger = get_logger(__name__)


class BaseAppException(Exception):
    """应用基础异常"""
    
    def __init__(
        self,
        message: str,
        status_code: int = 500,
        detail: Dict[str, Any] = None
    ):
        self.message = message
        self.status_code = status_code
        self.detail = detail or {}
        super().__init__(self.message)


class AuthenticationError(BaseAppException):
    """认证错误"""
    
    def __init__(self, message: str = "Authentication failed", detail: Dict = None):
        super().__init__(message, status.HTTP_401_UNAUTHORIZED, detail)


class AuthorizationError(BaseAppException):
    """授权错误"""
    
    def __init__(self, message: str = "Permission denied", detail: Dict = None):
        super().__init__(message, status.HTTP_403_FORBIDDEN, detail)


class NotFoundError(BaseAppException):
    """资源不存在错误"""
    
    def __init__(self, message: str = "Resource not found", detail: Dict = None):
        super().__init__(message, status.HTTP_404_NOT_FOUND, detail)


class ValidationError(BaseAppException):
    """验证错误"""
    
    def __init__(self, message: str = "Validation error", detail: Dict = None):
        super().__init__(message, status.HTTP_422_UNPROCESSABLE_ENTITY, detail)


class BusinessLogicError(BaseAppException):
    """业务逻辑错误"""
    
    def __init__(self, message: str = "Business logic error", detail: Dict = None):
        super().__init__(message, status.HTTP_400_BAD_REQUEST, detail)


class RateLimitError(BaseAppException):
    """速率限制错误"""
    
    def __init__(self, message: str = "Rate limit exceeded", detail: Dict = None):
        super().__init__(message, status.HTTP_429_TOO_MANY_REQUESTS, detail)


class ExternalServiceError(BaseAppException):
    """外部服务错误"""
    
    def __init__(self, message: str = "External service error", detail: Dict = None):
        super().__init__(message, status.HTTP_502_BAD_GATEWAY, detail)


def setup_exception_handlers(app: FastAPI) -> None:
    """设置全局异常处理器"""
    
    @app.exception_handler(BaseAppException)
    async def app_exception_handler(request: Request, exc: BaseAppException):
        """处理应用自定义异常"""
        logger.error(
            "Application exception",
            error=exc.message,
            status_code=exc.status_code,
            path=request.url.path
        )
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": {
                    "code": exc.status_code,
                    "message": exc.message,
                    "detail": exc.detail
                }
            }
        )
    
    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request,
        exc: RequestValidationError
    ):
        """处理请求验证异常"""
        logger.warning(
            "Validation error",
            errors=exc.errors(),
            path=request.url.path
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "success": False,
                "error": {
                    "code": 422,
                    "message": "Validation error",
                    "detail": {"errors": exc.errors()}
                }
            }
        )
    
    @app.exception_handler(SQLAlchemyError)
    async def database_exception_handler(request: Request, exc: SQLAlchemyError):
        """处理数据库异常"""
        logger.error(
            "Database error",
            error=str(exc),
            path=request.url.path
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "error": {
                    "code": 500,
                    "message": "Database error",
                    "detail": {"error": str(exc)} if False else {}
                }
            }
        )
    
    @app.exception_handler(Exception)
    async def general_exception_handler(request: Request, exc: Exception):
        """处理所有未捕获的异常"""
        logger.exception(
            "Unhandled exception",
            error=str(exc),
            path=request.url.path
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "error": {
                    "code": 500,
                    "message": "Internal server error",
                    "detail": {}
                }
            }
        )
