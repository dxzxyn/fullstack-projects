import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { getToken, removeToken, removeRefreshToken } from '@/utils/auth'
import router from '@/router'

// 创建axios实例
const request: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// 请求队列（用于取消重复请求）
const pendingMap = new Map<string, AbortController>()

// 生成请求key
const getRequestKey = (config: AxiosRequestConfig): string => {
  return `${config.method}_${config.url}_${JSON.stringify(config.params)}_${JSON.stringify(config.data)}`
}

// 添加请求到队列
const addPending = (config: AxiosRequestConfig): void => {
  const key = getRequestKey(config)
  const controller = new AbortController()
  config.signal = controller.signal
  pendingMap.set(key, controller)
}

// 移除请求从队列
const removePending = (config: AxiosRequestConfig): void => {
  const key = getRequestKey(config)
  if (pendingMap.has(key)) {
    const controller = pendingMap.get(key)
    controller?.abort()
    pendingMap.delete(key)
  }
}

// 标记是否正在刷新token
let isRefreshing = false
// 等待token刷新的请求队列
let refreshSubscribers: ((token: string) => void)[] = []

// 订阅token刷新
const subscribeTokenRefresh = (callback: (token: string) => void) => {
  refreshSubscribers.push(callback)
}

// 通知所有订阅者
const onTokenRefreshed = (newToken: string) => {
  refreshSubscribers.forEach(callback => callback(newToken))
  refreshSubscribers = []
}

// 请求拦截器
request.interceptors.request.use(
  (config) => {
    // 移除重复请求
    removePending(config)
    
    // 添加token
    const token = getToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    
    // 添加到请求队列（GET请求）
    if (config.method?.toLowerCase() === 'get') {
      addPending(config)
    }
    
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// 响应拦截器
request.interceptors.response.use(
  (response: AxiosResponse) => {
    // 移除请求
    removePending(response.config)

    const res = response.data

    // 如果返回的是blob，直接返回
    if (response.config.responseType === 'blob') {
      return response
    }

    // 处理业务错误
    // 支持两种格式：{ success: true, data: ... } 或 直接返回数据
    if (res.success !== undefined && !res.success) {
      ElMessage.error(res.message || '请求失败')
      return Promise.reject(new Error(res.message || '请求失败'))
    }

    // 如果有success字段，返回data；否则直接返回整个响应
    return res.success !== undefined ? res.data : res
  },
  async (error) => {
    // 移除请求
    if (error.config) {
      removePending(error.config)
    }
    
    // 处理取消请求
    if (error.name === 'AbortError' || error.message === 'canceled') {
      return Promise.reject(error)
    }
    
    const { response } = error
    const originalRequest = error.config
    
    if (response) {
      switch (response.status) {
        case 401:
          // 如果是刷新token的请求失败，直接登出
          if (originalRequest.url?.includes('/auth/refresh')) {
            const userStore = useUserStore()
            userStore.logout()
            ElMessageBox.confirm(
              '登录已过期，请重新登录',
              '提示',
              {
                confirmButtonText: '重新登录',
                cancelButtonText: '取消',
                type: 'warning'
              }
            ).then(() => {
              router.push('/login')
            })
            return Promise.reject(error)
          }
          
          // Token过期，尝试刷新
          if (!isRefreshing) {
            isRefreshing = true
            const userStore = useUserStore()
            
            try {
              await userStore.refreshUserToken()
              const newToken = userStore.token
              isRefreshing = false
              onTokenRefreshed(newToken)
              
              // 重试原请求
              originalRequest.headers.Authorization = `Bearer ${newToken}`
              return request(originalRequest)
            } catch (refreshError) {
              isRefreshing = false
              refreshSubscribers = []
              
              // 刷新失败，登出
              userStore.logout()
              ElMessageBox.confirm(
                '登录已过期，请重新登录',
                '提示',
                {
                  confirmButtonText: '重新登录',
                  cancelButtonText: '取消',
                  type: 'warning'
                }
              ).then(() => {
                router.push('/login')
              })
              return Promise.reject(refreshError)
            }
          } else {
            // 正在刷新中，将请求加入队列等待
            return new Promise((resolve) => {
              subscribeTokenRefresh((newToken: string) => {
                originalRequest.headers.Authorization = `Bearer ${newToken}`
                resolve(request(originalRequest))
              })
            })
          }
          
        case 403:
          ElMessage.error('没有权限执行此操作')
          break
          
        case 404:
          ElMessage.error('请求的资源不存在')
          break
          
        case 500:
          ElMessage.error('服务器内部错误')
          break
          
        default:
          ElMessage.error(response.data?.message || '请求失败')
      }
    } else {
      ElMessage.error('网络错误，请检查网络连接')
    }
    
    return Promise.reject(error)
  }
)

export default request
