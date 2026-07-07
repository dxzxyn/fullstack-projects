// 知识库相关类型定义

export interface KnowledgeBase {
  id: string
  name: string
  description?: string
  owner_id: string
  embedding_model: string
  chunk_size: number
  chunk_overlap: number
  status: 'active' | 'inactive' | 'maintenance'
  is_public: boolean
  tags: string[]
  category?: string
  document_count: number
  total_chunks: number
  total_tokens: number
  created_at: string
  updated_at?: string
}

export interface KnowledgeBaseCreate {
  name: string
  description?: string
  embedding_model?: string
  chunk_size?: number
  chunk_overlap?: number
  is_public?: boolean
  tags?: string[]
  category?: string
}

export interface KnowledgeBaseUpdate {
  name?: string
  description?: string
  is_public?: boolean
  tags?: string[]
  category?: string
  status?: 'active' | 'inactive' | 'maintenance'
}

export interface SearchRequest {
  query: string
  top_k?: number
  score_threshold?: number
}

export interface SearchResult {
  chunk_id: string
  document_id: string
  document_title: string
  content: string
  score: number
  page_number?: number
  chunk_index: number
}

export interface SearchResponse {
  query: string
  results: SearchResult[]
  total_results: number
  search_time_ms: number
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
