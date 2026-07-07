// 聊天相关类型定义

export interface ChatSession {
  id: string
  user_id: string
  knowledge_base_id?: string
  title?: string
  description?: string
  model_name: string
  temperature: number
  max_tokens: number
  message_count: number
  total_tokens_used: number
  is_active: boolean
  created_at: string
  updated_at?: string
}

export interface ChatSessionCreate {
  title?: string
  description?: string
  knowledge_base_id?: string
  model_name?: string
  temperature?: number
  max_tokens?: number
}

export interface ChatMessage {
  id: string
  session_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  status: 'pending' | 'streaming' | 'completed' | 'failed'
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  response_time_ms?: number
  created_at: string
  retrieval_results?: RetrievalResult[]
}

export interface RetrievalResult {
  id: string
  message_id: string
  document_id?: string
  chunk_id?: string
  content: string
  score: number
  rank: number
  document_title?: string
  chunk_index?: number
  page_number?: number
  created_at: string
}

export interface AskRequest {
  question: string
  session_id?: string
  knowledge_base_id?: string
  stream?: boolean
  temperature?: number
  max_tokens?: number
}

export interface AskResponse {
  session_id: string
  message_id: string
  answer: string
  sources: RetrievalResult[]
  tokens_used: number
  response_time_ms: number
  user_message: ChatMessage
  assistant_message: ChatMessage
}

export interface ChatHistory {
  session: ChatSession
  messages: ChatMessage[]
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
