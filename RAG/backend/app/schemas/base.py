"""
基础Schema定义
包含通用的响应模型和分页模型
"""
from typing import Generic, TypeVar, Optional, List
from pydantic import BaseModel, Field
from datetime import datetime

T = TypeVar("T")


class ResponseBase(BaseModel):
    """基础响应模型"""
    success: bool = Field(default=True, description="请求是否成功")
    message: Optional[str] = Field(default=None, description="响应消息")


class DataResponse(ResponseBase, Generic[T]):
    """数据响应模型"""
    data: T = Field(description="响应数据")


class ErrorResponse(ResponseBase):
    """错误响应模型"""
    success: bool = False
    error: dict = Field(default_factory=dict, description="错误详情")


class PaginationParams(BaseModel):
    """分页参数"""
    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=20, ge=1, le=100, description="每页数量")
    
    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


class PaginationInfo(BaseModel):
    """分页信息"""
    page: int = Field(description="当前页码")
    page_size: int = Field(description="每页数量")
    total: int = Field(description="总记录数")
    total_pages: int = Field(description="总页数")
    has_next: bool = Field(description="是否有下一页")
    has_prev: bool = Field(description="是否有上一页")


class PaginatedResponse(ResponseBase, Generic[T]):
    """分页响应模型"""
    data: List[T] = Field(description="数据列表")
    pagination: PaginationInfo = Field(description="分页信息")


class TimestampMixin(BaseModel):
    """时间戳混入类"""
    created_at: datetime = Field(description="创建时间")
    updated_at: Optional[datetime] = Field(default=None, description="更新时间")


class IDMixin(BaseModel):
    """ID混入类"""
    id: str = Field(description="唯一标识符")


class SoftDeleteMixin(BaseModel):
    """软删除混入类"""
    is_deleted: bool = Field(default=False, description="是否已删除")
    deleted_at: Optional[datetime] = Field(default=None, description="删除时间")
