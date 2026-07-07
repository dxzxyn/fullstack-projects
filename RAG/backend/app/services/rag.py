"""
RAG核心服务
处理文档检索和生成回答
"""
import time
from typing import List, Dict, Any, Optional, AsyncGenerator
from sqlalchemy.ext.asyncio import AsyncSession
from langchain_openai import OpenAIEmbeddings, ChatOpenAI
from langchain_chroma import Chroma
from langchain.schema import Document as LangchainDocument
from langchain.prompts import ChatPromptTemplate
from langchain.schema.runnable import RunnablePassthrough
from langchain.schema.output_parser import StrOutputParser

from app.core.config import settings
from app.core.logging import get_logger
from app.core.exceptions import BusinessLogicError, ExternalServiceError
from app.models.knowledge_base import KnowledgeBase, Document, DocumentChunk
from app.models.chat import ChatMessage, RetrievalResult, MessageRole, MessageStatus
from app.repositories.knowledge_base import document_chunk_repository
from app.repositories.chat import chat_message_repository, retrieval_result_repository
from app.schemas.knowledge_base import SearchResult
from app.schemas.chat import StreamChunk

logger = get_logger(__name__)


class RAGService:
    """RAG服务"""
    
    def __init__(self):
        self.embeddings = None
        self.vector_store = None
        self.llm = None
        self._initialized = False
    
    async def initialize(self):
        """初始化RAG服务"""
        if self._initialized:
            return
        
        try:
            # 初始化嵌入模型
            self.embeddings = OpenAIEmbeddings(
                api_key=settings.openai.api_key,
                base_url=settings.openai.base_url if settings.openai.base_url else None,
                model=settings.openai.embedding_model
            )
            
            # 初始化向量存储
            self.vector_store = Chroma(
                persist_directory=settings.chroma.persist_directory,
                embedding_function=self.embeddings,
                collection_name=settings.chroma.collection_name
            )
            
            # 初始化LLM
            self.llm = ChatOpenAI(
                api_key=settings.openai.api_key,
                base_url=settings.openai.base_url if settings.openai.base_url else None,
                model=settings.openai.model,
                temperature=settings.openai.temperature,
                max_tokens=settings.openai.max_tokens
            )
            
            self._initialized = True
            logger.info("RAG service initialized successfully")
            
        except Exception as e:
            logger.error("Failed to initialize RAG service", error=str(e))
            raise ExternalServiceError(f"RAG initialization failed: {str(e)}")
    
    async def search(
        self,
        query: str,
        knowledge_base_id: Optional[str] = None,
        top_k: int = 5,
        score_threshold: float = 0.7
    ) -> List[SearchResult]:
        """
        搜索相关文档
        
        Args:
            query: 查询文本
            knowledge_base_id: 知识库ID（可选）
            top_k: 返回结果数量
            score_threshold: 相似度阈值
        
        Returns:
            搜索结果列表
        """
        await self.initialize()
        
        try:
            start_time = time.time()
            
            # 构建过滤器
            filter_dict = None
            if knowledge_base_id:
                filter_dict = {"knowledge_base_id": knowledge_base_id}
            
            # 执行相似性搜索
            results = self.vector_store.similarity_search_with_score(
                query=query,
                k=top_k,
                filter=filter_dict
            )
            
            search_time = int((time.time() - start_time) * 1000)
            
            # 转换结果
            search_results = []
            for doc, score in results:
                if score >= score_threshold:
                    search_results.append(SearchResult(
                        chunk_id=doc.metadata.get("chunk_id", ""),
                        document_id=doc.metadata.get("document_id", ""),
                        document_title=doc.metadata.get("document_title", ""),
                        content=doc.page_content,
                        score=float(score),
                        page_number=doc.metadata.get("page_number"),
                        chunk_index=doc.metadata.get("chunk_index", 0)
                    ))
            
            logger.info(
                "Search completed",
                query=query[:50],
                results_count=len(search_results),
                search_time_ms=search_time
            )
            
            return search_results
            
        except Exception as e:
            logger.error("Search failed", error=str(e))
            raise ExternalServiceError(f"Search failed: {str(e)}")
    
    async def generate_answer(
        self,
        question: str,
        context: List[SearchResult],
        chat_history: Optional[List[Dict]] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        生成回答
        
        Args:
            question: 问题
            context: 检索到的上下文
            chat_history: 聊天历史
            temperature: 温度参数
            max_tokens: 最大Token数
        
        Returns:
            包含回答和元数据的字典
        """
        await self.initialize()
        
        try:
            start_time = time.time()
            
            # 构建上下文文本
            context_text = "\n\n".join([
                f"[文档: {result.document_title}]\n{result.content}"
                for result in context
            ])
            
            # 构建提示模板
            template = """基于以下上下文信息回答问题。如果上下文信息不足以回答问题，请明确说明。

上下文信息：
{context}

聊天历史：
{chat_history}

用户问题：{question}

请提供准确、简洁的回答，并在回答中引用相关文档信息。"""
            
            prompt = ChatPromptTemplate.from_template(template)
            
            # 格式化聊天历史
            history_text = ""
            if chat_history:
                for msg in chat_history[-5:]:  # 只使用最近5条消息
                    role = msg.get("role", "")
                    content = msg.get("content", "")
                    history_text += f"{role}: {content}\n"
            
            # 创建链
            chain = (
                {
                    "context": lambda x: context_text,
                    "chat_history": lambda x: history_text,
                    "question": RunnablePassthrough()
                }
                | prompt
                | self.llm.bind(
                    temperature=temperature or settings.openai.temperature,
                    max_tokens=max_tokens or settings.openai.max_tokens
                )
                | StrOutputParser()
            )
            
            # 生成回答
            answer = chain.invoke(question)
            
            response_time = int((time.time() - start_time) * 1000)
            
            logger.info(
                "Answer generated",
                question=question[:50],
                answer_length=len(answer),
                response_time_ms=response_time
            )
            
            return {
                "answer": answer,
                "response_time_ms": response_time
            }
            
        except Exception as e:
            logger.error("Answer generation failed", error=str(e))
            raise ExternalServiceError(f"Answer generation failed: {str(e)}")
    
    async def generate_answer_stream(
        self,
        question: str,
        context: List[SearchResult],
        chat_history: Optional[List[Dict]] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None
    ) -> AsyncGenerator[StreamChunk, None]:
        """
        流式生成回答
        
        Args:
            question: 问题
            context: 检索到的上下文
            chat_history: 聊天历史
            temperature: 温度参数
            max_tokens: 最大Token数
        
        Yields:
            流式响应块
        """
        await self.initialize()
        
        try:
            # 首先返回检索结果
            for idx, result in enumerate(context):
                yield StreamChunk(
                    type="source",
                    data={
                        "rank": idx + 1,
                        "document_title": result.document_title,
                        "score": result.score,
                        "page_number": result.page_number
                    }
                )
            
            # 构建上下文文本
            context_text = "\n\n".join([
                f"[文档: {result.document_title}]\n{result.content}"
                for result in context
            ])
            
            # 构建提示模板
            template = """基于以下上下文信息回答问题。如果上下文信息不足以回答问题，请明确说明。

上下文信息：
{context}

聊天历史：
{chat_history}

用户问题：{question}

请提供准确、简洁的回答，并在回答中引用相关文档信息。"""
            
            prompt = ChatPromptTemplate.from_template(template)
            
            # 格式化聊天历史
            history_text = ""
            if chat_history:
                for msg in chat_history[-5:]:
                    role = msg.get("role", "")
                    content = msg.get("content", "")
                    history_text += f"{role}: {content}\n"
            
            # 格式化提示
            formatted_prompt = prompt.format(
                context=context_text,
                chat_history=history_text,
                question=question
            )
            
            # 流式生成
            stream = self.llm.astream(
                formatted_prompt,
                temperature=temperature or settings.openai.temperature,
                max_tokens=max_tokens or settings.openai.max_tokens
            )
            
            async for chunk in stream:
                content = chunk.content if hasattr(chunk, 'content') else str(chunk)
                if content:
                    yield StreamChunk(
                        type="content",
                        data={"content": content}
                    )
            
            # 发送完成标记
            yield StreamChunk(
                type="complete",
                data={"status": "success"}
            )
            
        except Exception as e:
            logger.error("Stream generation failed", error=str(e))
            yield StreamChunk(
                type="error",
                data={"error": str(e)}
            )
    
    async def add_document_to_vector_store(
        self,
        chunks: List[DocumentChunk],
        knowledge_base_id: str
    ) -> List[str]:
        """
        将文档块添加到向量存储
        
        Args:
            chunks: 文档块列表
            knowledge_base_id: 知识库ID
        
        Returns:
            向量ID列表
        """
        await self.initialize()
        
        try:
            # 准备文档
            documents = []
            for chunk in chunks:
                doc = LangchainDocument(
                    page_content=chunk.content,
                    metadata={
                        "chunk_id": chunk.id,
                        "document_id": chunk.document_id,
                        "knowledge_base_id": knowledge_base_id,
                        "chunk_index": chunk.chunk_index,
                        "page_number": chunk.page_number,
                        "section_title": chunk.section_title
                    }
                )
                documents.append(doc)
            
            # 添加到向量存储
            vector_ids = self.vector_store.add_documents(documents)
            
            logger.info(
                "Documents added to vector store",
                chunk_count=len(chunks),
                knowledge_base_id=knowledge_base_id
            )
            
            return vector_ids
            
        except Exception as e:
            logger.error("Failed to add documents to vector store", error=str(e))
            raise ExternalServiceError(f"Vector store operation failed: {str(e)}")
    
    async def delete_document_from_vector_store(
        self,
        document_id: str
    ) -> bool:
        """
        从向量存储中删除文档
        
        Args:
            document_id: 文档ID
        
        Returns:
            是否删除成功
        """
        await self.initialize()
        
        try:
            # 删除所有相关向量
            self.vector_store.delete(
                filter={"document_id": document_id}
            )
            
            logger.info("Document deleted from vector store", document_id=document_id)
            return True
            
        except Exception as e:
            logger.error("Failed to delete document from vector store", error=str(e))
            raise ExternalServiceError(f"Vector store operation failed: {str(e)}")


# 服务实例
rag_service = RAGService()
