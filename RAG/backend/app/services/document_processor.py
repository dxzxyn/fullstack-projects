"""
文档处理服务
处理文档上传、解析和向量化
"""
import os
import uuid
import hashlib
from typing import List, Dict, Any, Optional
from pathlib import Path
import aiofiles
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.logging import get_logger
from app.core.exceptions import BusinessLogicError, ValidationError
from app.models.knowledge_base import Document, DocumentChunk, DocumentStatus, DocumentType
from app.repositories.knowledge_base import document_repository, document_chunk_repository
from app.services.rag import rag_service

logger = get_logger(__name__)


class DocumentProcessorService:
    """文档处理服务"""
    
    def __init__(self):
        self.upload_dir = Path(settings.upload.directory)
        self.upload_dir.mkdir(parents=True, exist_ok=True)
    
    def _get_file_extension(self, filename: str) -> str:
        """获取文件扩展名"""
        return filename.split('.')[-1].lower()
    
    def _validate_file(self, filename: str, file_size: int) -> None:
        """验证文件"""
        ext = self._get_file_extension(filename)
        
        if ext not in settings.upload.allowed_extensions:
            raise ValidationError(
                f"File type not allowed. Allowed types: {settings.upload.allowed_extensions}"
            )
        
        if file_size > settings.upload.max_file_size:
            max_size_mb = settings.upload.max_file_size / (1024 * 1024)
            raise ValidationError(f"File too large. Max size: {max_size_mb}MB")
    
    def _get_document_type(self, filename: str) -> DocumentType:
        """根据文件名获取文档类型"""
        ext = self._get_file_extension(filename)
        
        type_mapping = {
            'pdf': DocumentType.PDF,
            'docx': DocumentType.DOCX,
            'txt': DocumentType.TXT,
            'md': DocumentType.MD,
            'html': DocumentType.HTML,
        }
        
        return type_mapping.get(ext, DocumentType.TXT)
    
    async def save_uploaded_file(
        self,
        file_content: bytes,
        original_filename: str
    ) -> str:
        """
        保存上传的文件
        
        Args:
            file_content: 文件内容
            original_filename: 原始文件名
        
        Returns:
            保存的文件路径
        """
        # 生成唯一文件名
        file_hash = hashlib.md5(file_content).hexdigest()[:12]
        ext = self._get_file_extension(original_filename)
        filename = f"{file_hash}_{uuid.uuid4().hex[:8]}.{ext}"
        
        # 按日期组织文件
        from datetime import datetime
        date_dir = datetime.now().strftime("%Y/%m")
        save_dir = self.upload_dir / date_dir
        save_dir.mkdir(parents=True, exist_ok=True)
        
        file_path = save_dir / filename
        
        # 异步写入文件
        async with aiofiles.open(file_path, 'wb') as f:
            await f.write(file_content)
        
        return str(file_path.relative_to(self.upload_dir))
    
    async def parse_document(self, file_path: str, doc_type: DocumentType) -> str:
        """
        解析文档内容
        
        Args:
            file_path: 文件路径
            doc_type: 文档类型
        
        Returns:
            文档文本内容
        """
        full_path = self.upload_dir / file_path
        
        try:
            if doc_type == DocumentType.PDF:
                return await self._parse_pdf(full_path)
            elif doc_type == DocumentType.DOCX:
                return await self._parse_docx(full_path)
            elif doc_type in [DocumentType.TXT, DocumentType.MD]:
                return await self._parse_text(full_path)
            else:
                raise BusinessLogicError(f"Unsupported document type: {doc_type}")
                
        except Exception as e:
            logger.error("Document parsing failed", error=str(e), file_path=file_path)
            raise BusinessLogicError(f"Failed to parse document: {str(e)}")
    
    async def _parse_pdf(self, file_path: Path) -> str:
        """解析PDF文件"""
        try:
            from pypdf import PdfReader
            reader = PdfReader(str(file_path))
            text = ""
            for page in reader.pages:
                text += page.extract_text() + "\n"
            return text
        except Exception as e:
            logger.error("PDF parsing failed", error=str(e))
            raise
    
    async def _parse_docx(self, file_path: Path) -> str:
        """解析DOCX文件"""
        try:
            from docx import Document
            doc = Document(str(file_path))
            text = ""
            for para in doc.paragraphs:
                text += para.text + "\n"
            return text
        except Exception as e:
            logger.error("DOCX parsing failed", error=str(e))
            raise
    
    async def _parse_text(self, file_path: Path) -> str:
        """解析文本文件"""
        try:
            async with aiofiles.open(file_path, 'r', encoding='utf-8') as f:
                return await f.read()
        except UnicodeDecodeError:
            # 尝试其他编码
            async with aiofiles.open(file_path, 'r', encoding='gbk') as f:
                return await f.read()
    
    def chunk_text(
        self,
        text: str,
        chunk_size: int = None,
        chunk_overlap: int = None
    ) -> List[Dict[str, Any]]:
        """
        将文本分块
        
        Args:
            text: 文本内容
            chunk_size: 块大小
            chunk_overlap: 块重叠
        
        Returns:
            文本块列表
        """
        chunk_size = chunk_size or settings.upload.chunk_size
        chunk_overlap = chunk_overlap or settings.upload.chunk_overlap
        
        chunks = []
        start = 0
        chunk_index = 0
        
        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end]
            
            # 尝试在句子边界分割
            if end < len(text):
                # 查找最近的句号、问号或换行符
                for delimiter in ['。', '？', '！', '.', '?', '!', '\n']:
                    last_delim = chunk_text.rfind(delimiter)
                    if last_delim > chunk_size * 0.5:  # 至少保留50%的内容
                        chunk_text = chunk_text[:last_delim + 1]
                        end = start + len(chunk_text)
                        break
            
            chunks.append({
                "content": chunk_text.strip(),
                "chunk_index": chunk_index,
                "char_count": len(chunk_text)
            })
            
            chunk_index += 1
            start = end - chunk_overlap
        
        return chunks
    
    async def process_document(
        self,
        db: AsyncSession,
        document_id: str,
        chunk_size: int = None,
        chunk_overlap: int = None
    ) -> bool:
        """
        处理文档（解析、分块、向量化）
        
        Args:
            db: 数据库会话
            document_id: 文档ID
            chunk_size: 块大小
            chunk_overlap: 块重叠
        
        Returns:
            是否处理成功
        """
        document = await document_repository.get_by_id(db, document_id)
        if not document:
            raise BusinessLogicError("Document not found")
        
        try:
            # 更新状态为处理中
            document.status = DocumentStatus.PROCESSING
            await db.flush()
            
            # 1. 解析文档
            logger.info("Parsing document", document_id=document_id)
            content = await self.parse_document(document.file_path, document.file_type)
            
            if not content.strip():
                raise BusinessLogicError("Document is empty or could not be parsed")
            
            # 提取摘要（前500字符）
            document.content_summary = content[:500] + "..." if len(content) > 500 else content
            
            # 2. 分块
            logger.info("Chunking document", document_id=document_id)
            chunks_data = self.chunk_text(content, chunk_size, chunk_overlap)
            
            # 3. 保存块到数据库
            logger.info("Saving chunks", document_id=document_id, chunk_count=len(chunks_data))
            chunk_objects = []
            for chunk_data in chunks_data:
                chunk = await document_chunk_repository.create(
                    db,
                    {
                        "document_id": document_id,
                        "content": chunk_data["content"],
                        "chunk_index": chunk_data["chunk_index"],
                        "char_count": chunk_data["char_count"]
                    }
                )
                chunk_objects.append(chunk)
            
            # 4. 向量化并添加到向量存储
            logger.info("Adding to vector store", document_id=document_id)
            knowledge_base_id = document.knowledge_base_id
            vector_ids = await rag_service.add_document_to_vector_store(
                chunk_objects,
                knowledge_base_id
            )
            
            # 更新块的vector_id
            for chunk, vector_id in zip(chunk_objects, vector_ids):
                chunk.vector_id = vector_id
            
            # 5. 更新文档状态
            document.status = DocumentStatus.COMPLETED
            document.chunk_count = len(chunks_data)
            from datetime import datetime
            document.processed_at = datetime.utcnow()
            
            await db.flush()
            
            logger.info(
                "Document processed successfully",
                document_id=document_id,
                chunk_count=len(chunks_data)
            )
            
            return True
            
        except Exception as e:
            logger.error("Document processing failed", error=str(e), document_id=document_id)
            document.status = DocumentStatus.FAILED
            document.processing_error = str(e)
            await db.flush()
            return False
    
    async def delete_document(
        self,
        db: AsyncSession,
        document_id: str
    ) -> bool:
        """
        删除文档
        
        Args:
            db: 数据库会话
            document_id: 文档ID
        
        Returns:
            是否删除成功
        """
        document = await document_repository.get_by_id(db, document_id)
        if not document:
            raise BusinessLogicError("Document not found")
        
        try:
            # 1. 从向量存储中删除
            await rag_service.delete_document_from_vector_store(document_id)
            
            # 2. 删除数据库中的块
            await document_chunk_repository.delete_by_document(db, document_id)
            
            # 3. 删除物理文件
            file_path = self.upload_dir / document.file_path
            if file_path.exists():
                file_path.unlink()
            
            # 4. 删除数据库记录
            await document_repository.delete(db, document_id)
            
            logger.info("Document deleted", document_id=document_id)
            return True
            
        except Exception as e:
            logger.error("Document deletion failed", error=str(e), document_id=document_id)
            raise BusinessLogicError(f"Failed to delete document: {str(e)}")


# 服务实例
document_processor_service = DocumentProcessorService()
