import request from './request'
import type { 
  KnowledgeBase, 
  KnowledgeBaseCreate, 
  KnowledgeBaseUpdate,
  SearchRequest,
  SearchResponse,
  PaginatedResponse 
} from '@/types/knowledgeBase'

// 获取知识库列表
export const getKnowledgeBases = (params?: { mine_only?: boolean; skip?: number; limit?: number }): Promise<PaginatedResponse<KnowledgeBase>> => {
  return request.get('/v1/knowledge-bases', { params })
}

// 获取知识库详情
export const getKnowledgeBaseDetail = (id: string): Promise<KnowledgeBase> => {
  return request.get(`/v1/knowledge-bases/${id}`)
}

// 创建知识库
export const createKnowledgeBase = (data: KnowledgeBaseCreate): Promise<KnowledgeBase> => {
  return request.post('/v1/knowledge-bases', data)
}

// 更新知识库
export const updateKnowledgeBase = (id: string, data: KnowledgeBaseUpdate): Promise<KnowledgeBase> => {
  return request.put(`/v1/knowledge-bases/${id}`, data)
}

// 删除知识库
export const deleteKnowledgeBase = (id: string): Promise<void> => {
  return request.delete(`/v1/knowledge-bases/${id}`)
}

// 搜索知识库
export const searchKnowledgeBase = (kbId: string, data: SearchRequest): Promise<SearchResponse> => {
  return request.post(`/v1/knowledge-bases/${kbId}/search`, data)
}
