"""
系统配置相关Schema
"""
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime, date

from app.schemas.base import TimestampMixin, IDMixin, ResponseBase, PaginatedResponse
from app.models.system import SettingCategory, AuditAction


# ============ 系统设置Schema ============

class SystemSettingBase(BaseModel):
    """系统设置基础信息"""
    key: str = Field(..., max_length=100, description="设置键")
    value: str = Field(..., description="设置值")
    value_type: str = Field(default="string", description="值类型")


class SystemSettingCreate(SystemSettingBase):
    """系统设置创建Schema"""
    category: SettingCategory = Field(default=SettingCategory.GENERAL, description="分类")
    description: Optional[str] = Field(default=None, description="描述")
    is_editable: bool = Field(default=True, description="是否可编辑")
    is_visible: bool = Field(default=True, description="是否可见")


class SystemSettingUpdate(BaseModel):
    """系统设置更新Schema"""
    value: str = Field(..., description="设置值")


class SystemSettingResponse(SystemSettingBase, IDMixin):
    """系统设置响应Schema"""
    category: SettingCategory = Field(description="分类")
    description: Optional[str] = Field(default=None, description="描述")
    is_editable: bool = Field(description="是否可编辑")
    is_visible: bool = Field(description="是否可见")
    created_at: datetime = Field(description="创建时间")
    updated_at: Optional[datetime] = Field(default=None, description="更新时间")
    
    class Config:
        from_attributes = True


class SystemSettingsBatchUpdate(BaseModel):
    """批量更新设置Schema"""
    settings: Dict[str, str] = Field(..., description="设置键值对")


# ============ 审计日志Schema ============

class AuditLogResponse(IDMixin):
    """审计日志响应Schema"""
    user_id: Optional[str] = Field(default=None, description="用户ID")
    username: Optional[str] = Field(default=None, description="用户名")
    action: AuditAction = Field(description="操作类型")
    resource_type: Optional[str] = Field(default=None, description="资源类型")
    resource_id: Optional[str] = Field(default=None, description="资源ID")
    description: Optional[str] = Field(default=None, description="描述")
    old_values: Optional[Dict[str, Any]] = Field(default=None, description="旧值")
    new_values: Optional[Dict[str, Any]] = Field(default=None, description="新值")
    ip_address: Optional[str] = Field(default=None, description="IP地址")
    user_agent: Optional[str] = Field(default=None, description="用户代理")
    request_path: Optional[str] = Field(default=None, description="请求路径")
    request_method: Optional[str] = Field(default=None, description="请求方法")
    created_at: datetime = Field(description="创建时间")
    
    class Config:
        from_attributes = True


class AuditLogListResponse(PaginatedResponse[AuditLogResponse]):
    """审计日志列表响应"""
    pass


# ============ 使用统计Schema ============

class UsageStatisticsResponse(IDMixin):
    """使用统计响应Schema"""
    date: date = Field(description="统计日期")
    total_users: int = Field(default=0, description="总用户数")
    active_users: int = Field(default=0, description="活跃用户数")
    new_users: int = Field(default=0, description="新增用户数")
    total_knowledge_bases: int = Field(default=0, description="总知识库数")
    new_documents: int = Field(default=0, description="新增文档数")
    total_documents: int = Field(default=0, description="总文档数")
    total_chat_sessions: int = Field(default=0, description="总会话数")
    total_messages: int = Field(default=0, description="总消息数")
    total_questions: int = Field(default=0, description="总问题数")
    total_prompt_tokens: int = Field(default=0, description="总提示Token数")
    total_completion_tokens: int = Field(default=0, description="总完成Token数")
    total_tokens: int = Field(default=0, description="总Token数")
    total_storage_bytes: int = Field(default=0, description="总存储字节数")
    created_at: datetime = Field(description="创建时间")
    updated_at: Optional[datetime] = Field(default=None, description="更新时间")
    
    class Config:
        from_attributes = True


class UsageStatisticsSummary(ResponseBase):
    """使用统计摘要响应"""
    today: UsageStatisticsResponse = Field(description="今日统计")
    this_week: Dict[str, Any] = Field(description="本周统计")
    this_month: Dict[str, Any] = Field(description="本月统计")
    total: Dict[str, Any] = Field(description="总计")


# ============ LLM提供商Schema ============

class LLMProviderBase(BaseModel):
    """LLM提供商基础信息"""
    name: str = Field(..., max_length=100, description="提供商名称")
    provider_type: str = Field(..., max_length=50, description="提供商类型")
    default_model: str = Field(..., max_length=100, description="默认模型")


class LLMProviderCreate(LLMProviderBase):
    """LLM提供商创建Schema"""
    api_key: Optional[str] = Field(default=None, description="API密钥")
    api_base: Optional[str] = Field(default=None, description="API基础URL")
    api_version: Optional[str] = Field(default=None, description="API版本")
    config: Dict[str, Any] = Field(default_factory=dict, description="配置")


class LLMProviderUpdate(BaseModel):
    """LLM提供商更新Schema"""
    name: Optional[str] = Field(default=None, max_length=100)
    api_key: Optional[str] = Field(default=None)
    api_base: Optional[str] = Field(default=None)
    default_model: Optional[str] = Field(default=None, max_length=100)
    is_active: Optional[bool] = Field(default=None)
    config: Optional[Dict[str, Any]] = Field(default=None)


class LLMProviderResponse(LLMProviderBase, IDMixin, TimestampMixin):
    """LLM提供商响应Schema"""
    api_base: Optional[str] = Field(default=None, description="API基础URL")
    api_version: Optional[str] = Field(default=None, description="API版本")
    is_active: bool = Field(description="是否激活")
    is_default: bool = Field(description="是否默认")
    config: Dict[str, Any] = Field(default_factory=dict, description="配置")
    
    class Config:
        from_attributes = True


class LLMProviderListResponse(PaginatedResponse[LLMProviderResponse]):
    """LLM提供商列表响应"""
    pass


# ============ 检索器配置Schema ============

class RetrieverConfigBase(BaseModel):
    """检索器配置基础信息"""
    name: str = Field(..., max_length=100, description="配置名称")
    description: Optional[str] = Field(default=None, description="配置描述")


class RetrieverConfigCreate(RetrieverConfigBase):
    """检索器配置创建Schema"""
    search_type: str = Field(default="similarity", description="搜索类型")
    top_k: int = Field(default=5, ge=1, le=50, description="返回数量")
    score_threshold: float = Field(default=0.7, ge=0, le=1, description="相似度阈值")
    enable_rerank: bool = Field(default=False, description="是否启用重排序")
    rerank_model: Optional[str] = Field(default=None, description="重排序模型")
    rerank_top_k: int = Field(default=3, ge=1, le=20, description="重排序返回数量")


class RetrieverConfigUpdate(BaseModel):
    """检索器配置更新Schema"""
    name: Optional[str] = Field(default=None, max_length=100)
    description: Optional[str] = Field(default=None)
    search_type: Optional[str] = Field(default=None)
    top_k: Optional[int] = Field(default=None, ge=1, le=50)
    score_threshold: Optional[float] = Field(default=None, ge=0, le=1)
    enable_rerank: Optional[bool] = Field(default=None)
    rerank_model: Optional[str] = Field(default=None)
    rerank_top_k: Optional[int] = Field(default=None, ge=1, le=20)
    is_active: Optional[bool] = Field(default=None)


class RetrieverConfigResponse(RetrieverConfigBase, IDMixin, TimestampMixin):
    """检索器配置响应Schema"""
    search_type: str = Field(description="搜索类型")
    top_k: int = Field(description="返回数量")
    score_threshold: float = Field(description="相似度阈值")
    enable_rerank: bool = Field(description="是否启用重排序")
    rerank_model: Optional[str] = Field(default=None, description="重排序模型")
    rerank_top_k: int = Field(description="重排序返回数量")
    is_active: bool = Field(description="是否激活")
    is_default: bool = Field(description="是否默认")
    
    class Config:
        from_attributes = True


class RetrieverConfigListResponse(PaginatedResponse[RetrieverConfigResponse]):
    """检索器配置列表响应"""
    pass


# ============ 系统状态Schema ============

class SystemStatusResponse(ResponseBase):
    """系统状态响应"""
    status: str = Field(description="系统状态")
    version: str = Field(description="系统版本")
    uptime_seconds: int = Field(description="运行时间（秒）")
    database_status: str = Field(description="数据库状态")
    redis_status: str = Field(description="Redis状态")
    vector_store_status: str = Field(description="向量存储状态")


class SystemMetricsResponse(ResponseBase):
    """系统指标响应"""
    cpu_usage_percent: float = Field(description="CPU使用率")
    memory_usage_percent: float = Field(description="内存使用率")
    disk_usage_percent: float = Field(description="磁盘使用率")
    active_connections: int = Field(description="活跃连接数")
    request_count_1m: int = Field(description="1分钟请求数")
    average_response_time_ms: float = Field(description="平均响应时间（毫秒）")
