import request from './request'
import type { 
  Document, 
  DocumentUploadResponse,
  PaginatedResponse 
} from '@/types/document'

// 获取文档列表
export const getDocuments = (params: { 
  knowledge_base_id: string
  page?: number
  page_size?: number
  status?: string 
}): Promise<PaginatedResponse<Document>> => {
  return request.get('/v1/documents', { params })
}

// 获取文档详情
export const getDocumentDetail = (id: string): Promise<Document> => {
  return request.get(`/v1/documents/${id}`)
}

// 上传文档
export const uploadDocument = (data: FormData): Promise<DocumentUploadResponse> => {
  return request.post('/v1/documents/upload', data, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

// 批量上传文档
export const batchUploadDocuments = (data: FormData): Promise<{ total_files: number; success_count: number; failed_count: number; results: DocumentUploadResponse[] }> => {
  return request.post('/v1/documents/batch-upload', data, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

// 删除文档
export const deleteDocument = (id: string): Promise<void> => {
  return request.delete(`/v1/documents/${id}`)
}
