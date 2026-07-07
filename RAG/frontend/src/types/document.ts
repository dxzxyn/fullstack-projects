// 文档相关类型定义

export interface Document {
  id: string
  knowledge_base_id: string
  filename: string
  original_filename: string
  file_path: string
  file_size: number
  file_type: 'pdf' | 'docx' | 'txt' | 'md' | 'html'
  mime_type?: string
  title?: string
  content_summary?: string
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'deleted'
  processing_error?: string
  chunk_count: number
  total_tokens: number
  metadata?: Record<string, any>
  created_at: string
  updated_at?: string
  processed_at?: string
}

export interface DocumentUploadResponse {
  document_id: string
  filename: string
  file_size: number
  status: string
  message: string
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    page_size: number
    total: number
    total_pages: number
    has_next: boolean
    has_prev: boolean
  }
}
