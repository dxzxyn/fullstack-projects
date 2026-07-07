import axios, { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import toast from 'react-hot-toast'

// API基础配置
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

// 创建axios实例
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求拦截器
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 从localStorage获取token
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error: AxiosError) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response
  },
  (error: AxiosError<{ message?: string; error?: string }>) => {
    const { response } = error
    
    if (response) {
      const { status, data } = response
      
      // 处理不同的错误状态码
      switch (status) {
        case 400:
          toast.error(data?.message || '请求参数错误')
          break
        case 401:
          toast.error('登录已过期，请重新登录')
          // 清除token并重定向到登录页
          localStorage.removeItem('token')
          window.location.href = '/login'
          break
        case 403:
          toast.error(data?.message || '权限不足')
          break
        case 404:
          toast.error(data?.message || '请求的资源不存在')
          break
        case 409:
          toast.error(data?.message || '数据冲突')
          break
        case 422:
          toast.error(data?.message || '数据验证失败')
          break
        case 429:
          toast.error('请求过于频繁，请稍后再试')
          break
        case 500:
          toast.error('服务器内部错误')
          break
        default:
          toast.error(data?.message || '请求失败')
      }
    } else if (error.request) {
      // 请求发送但没有收到响应
      toast.error('网络连接失败，请检查网络设置')
    } else {
      // 请求配置出错
      toast.error('请求配置错误')
    }
    
    return Promise.reject(error)
  }
)

// 任务相关API
export const taskApi = {
  // 获取任务列表
  getTasks: (params?: {
    projectId?: string
    status?: string
    priority?: string
    assigneeId?: string
    search?: string
    page?: number
    limit?: number
  }) => api.get('/tasks', { params }),

  // 获取单个任务
  getTask: (id: string) => api.get(`/tasks/${id}`),

  // 创建任务
  createTask: (data: {
    title: string
    description?: string
    projectId?: string
    priority?: string
    dueDate?: string
    assigneeId?: string
    parentId?: string
  }) => api.post('/tasks', data),

  // 更新任务
  updateTask: (id: string, data: Partial<{
    title: string
    description: string
    status: string
    priority: string
    dueDate: string
    assigneeId: string
  }>) => api.patch(`/tasks/${id}`, data),

  // 删除任务
  deleteTask: (id: string) => api.delete(`/tasks/${id}`),

  // AI任务分解
  aiBreakdown: (id: string) => api.post(`/tasks/${id}/ai-breakdown`),

  // AI优先级推荐
  aiSuggestPriority: (id: string) => api.post(`/tasks/${id}/ai-priority`),
}

// 项目相关API
export const projectApi = {
  // 获取项目列表
  getProjects: () => api.get('/projects'),

  // 获取单个项目
  getProject: (id: string) => api.get(`/projects/${id}`),

  // 创建项目
  createProject: (data: { name: string; description?: string }) =>
    api.post('/projects', data),

  // 更新项目
  updateProject: (id: string, data: Partial<{ name: string; description: string; status: string }>) =>
    api.patch(`/projects/${id}`, data),

  // 删除项目
  deleteProject: (id: string) => api.delete(`/projects/${id}`),

  // 添加项目成员
  addMember: (projectId: string, userId: string, role?: string) =>
    api.post(`/projects/${projectId}/members`, { userId, role }),

  // 移除项目成员
  removeMember: (projectId: string, userId: string) =>
    api.delete(`/projects/${projectId}/members/${userId}`),
}

// AI相关API
export const aiApi = {
  // 任务分解
  breakdownTask: (title: string, description: string, context?: string) =>
    api.post('/ai/breakdown', { title, description, context }),

  // 优化描述
  optimizeDescription: (title: string, description: string) =>
    api.post('/ai/optimize-description', { title, description }),

  // 获取完成建议
  getCompletionSuggestions: (taskId: string) =>
    api.post(`/ai/suggestions/${taskId}`),

  // 分析项目风险
  analyzeProjectRisks: (projectId: string) =>
    api.post(`/ai/analyze-risks/${projectId}`),
}

// 仪表板相关API
export const dashboardApi = {
  // 获取统计数据
  getStats: () => api.get('/dashboard/stats'),

  // 获取任务趋势
  getTaskTrends: (period?: string) => api.get('/dashboard/trends', { params: { period } }),

  // 获取团队效率
  getTeamEfficiency: () => api.get('/dashboard/team-efficiency'),
}

// 用户相关API
export const userApi = {
  // 获取当前用户
  getCurrentUser: () => api.get('/users/me'),

  // 更新用户信息
  updateProfile: (data: Partial<{ username: string; avatar: string }>) =>
    api.patch('/users/me', data),

  // 修改密码
  changePassword: (oldPassword: string, newPassword: string) =>
    api.post('/users/change-password', { oldPassword, newPassword }),

  // 搜索用户
  searchUsers: (query: string) => api.get('/users/search', { params: { q: query } }),
}

export default api
