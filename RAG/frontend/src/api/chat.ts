import request from './request'
import { getToken } from '@/utils/auth'
import type {
  ChatSession,
  ChatSessionCreate,
  ChatMessage,
  AskRequest,
  AskResponse,
  ChatHistory,
  PaginatedResponse
} from '@/types/chat'

// 获取聊天会话列表
export const getChatSessions = (params?: { page?: number; page_size?: number }): Promise<PaginatedResponse<ChatSession>> => {
  return request.get('/v1/chat/sessions', { params })
}

// 创建聊天会话
export const createChatSession = (data: ChatSessionCreate): Promise<ChatSession> => {
  return request.post('/v1/chat/sessions', data)
}

// 获取聊天会话详情
export const getChatHistory = (sessionId: string): Promise<ChatHistory> => {
  return request.get(`/v1/chat/sessions/${sessionId}`)
}

// 更新聊天会话
export const updateChatSession = (sessionId: string, data: Partial<ChatSession>): Promise<ChatSession> => {
  return request.put(`/v1/chat/sessions/${sessionId}`, data)
}

// 删除聊天会话
export const deleteChatSession = (sessionId: string): Promise<void> => {
  return request.delete(`/v1/chat/sessions/${sessionId}`)
}

// 发送消息（非流式）
export const sendMessage = (data: AskRequest): Promise<AskResponse> => {
  return request.post('/v1/chat/ask', data)
}

// 发送消息（流式）- 使用EventSource
export const sendMessageStream = (
  data: AskRequest,
  onChunk: (chunk: any) => void
): Promise<void> => {
  return new Promise((resolve, reject) => {
    // 构建查询参数
    const params = new URLSearchParams()
    params.append('question', data.question)

    // 安全地添加可选参数
    if (data.session_id && typeof data.session_id === 'string') {
      params.append('session_id', data.session_id)
    }
    if (data.knowledge_base_id && typeof data.knowledge_base_id === 'string') {
      params.append('knowledge_base_id', data.knowledge_base_id)
    }

    // 添加token用于认证（EventSource不支持自定义headers）
    const token = getToken()
    console.log('DEBUG: Token from cookie:', token ? 'exists' : 'missing')
    if (token) {
      params.append('token', token)
    } else {
      reject(new Error('未登录，请先登录'))
      return
    }

    const url = `/api/v1/chat/ask/stream?${params.toString()}`
    console.log('DEBUG: Connecting to:', url.substring(0, 50) + '...')

    const eventSource = new EventSource(url)

    eventSource.onmessage = (event) => {
      try {
        const chunk = JSON.parse(event.data)
        onChunk(chunk)

        if (chunk.type === 'complete' || chunk.type === 'error') {
          eventSource.close()
          resolve()
        }
      } catch (error) {
        console.error('Parse chunk error:', error)
      }
    }

    eventSource.onerror = (error) => {
      eventSource.close()
      reject(error)
    }
  })
}
