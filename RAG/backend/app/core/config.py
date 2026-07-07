"""
企业级配置管理模块
采用Pydantic Settings进行环境变量管理和配置验证
"""
from functools import lru_cache
from typing import List, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    """数据库配置"""
    model_config = SettingsConfigDict(env_prefix="DB_")
    
    url: str = Field(default="mysql+aiomysql://root:password@localhost:3306/rag_system")
    pool_size: int = Field(default=20)
    max_overflow: int = Field(default=30)
    pool_pre_ping: bool = Field(default=True)
    echo: bool = Field(default=False)


class RedisSettings(BaseSettings):
    """Redis配置"""
    model_config = SettingsConfigDict(env_prefix="REDIS_")
    
    url: str = Field(default="redis://localhost:6379/0")
    password: Optional[str] = Field(default=None)


class JWTSettings(BaseSettings):
    """JWT认证配置"""
    model_config = SettingsConfigDict(env_prefix="JWT_")
    
    secret_key: str = Field(default="your-secret-key-minimum-32-characters-long")
    algorithm: str = Field(default="HS256")
    access_token_expire_minutes: int = Field(default=30)
    refresh_token_expire_days: int = Field(default=7)


class OpenAISettings(BaseSettings):
    """OpenAI API配置"""
    model_config = SettingsConfigDict(env_prefix="OPENAI_")
    
    api_key: str = Field(default="")
    base_url: str = Field(default="https://api.openai.com/v1")
    model: str = Field(default="gpt-4-turbo-preview")
    embedding_model: str = Field(default="text-embedding-3-small")
    max_tokens: int = Field(default=4096)
    temperature: float = Field(default=0.7)


class ChromaSettings(BaseSettings):
    """Chroma向量数据库配置"""
    model_config = SettingsConfigDict(env_prefix="CHROMA_")
    
    persist_directory: str = Field(default="./chroma_db")
    collection_name: str = Field(default="rag_documents")
    distance_function: str = Field(default="cosine")


class UploadSettings(BaseSettings):
    """文件上传配置"""
    model_config = SettingsConfigDict(env_prefix="UPLOAD_")
    
    directory: str = Field(default="./uploads")
    max_file_size: int = Field(default=50 * 1024 * 1024)  # 50MB
    allowed_extensions: List[str] = Field(default=["pdf", "docx", "txt", "md"])
    chunk_size: int = Field(default=1000)
    chunk_overlap: int = Field(default=200)


class Settings(BaseSettings):
    """
    应用主配置类
    集中管理所有配置项，支持从环境变量加载
    """
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore"
    )
    
    # 应用基础配置
    app_name: str = Field(default="Enterprise RAG System")
    app_version: str = Field(default="1.0.0")
    debug: bool = Field(default=False)
    environment: str = Field(default="production")
    
    # 服务器配置
    host: str = Field(default="0.0.0.0")
    port: int = Field(default=8000)
    workers: int = Field(default=4)
    
    # 日志配置
    log_level: str = Field(default="INFO")
    log_format: str = Field(default="json")
    
    # 监控配置
    enable_metrics: bool = Field(default=True)
    metrics_port: int = Field(default=9090)
    
    # 子配置
    database: DatabaseSettings = Field(default_factory=DatabaseSettings)
    redis: RedisSettings = Field(default_factory=RedisSettings)
    jwt: JWTSettings = Field(default_factory=JWTSettings)
    openai: OpenAISettings = Field(default_factory=OpenAISettings)
    chroma: ChromaSettings = Field(default_factory=ChromaSettings)
    upload: UploadSettings = Field(default_factory=UploadSettings)
    
    @field_validator("environment")
    @classmethod
    def validate_environment(cls, v):
        allowed = ["development", "staging", "production"]
        if v.lower() not in allowed:
            raise ValueError(f"environment must be one of {allowed}")
        return v.lower()
    
    @property
    def is_development(self) -> bool:
        return self.environment == "development"
    
    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache()
def get_settings() -> Settings:
    """
    获取配置单例
    使用lru_cache确保配置只加载一次
    """
    return Settings()


# 全局配置实例
settings = get_settings()
