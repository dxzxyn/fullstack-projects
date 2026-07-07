import { get, post, request } from './request'
import { API_BASE_URL } from '@/config'
import type { FoodLog, FoodLogListResponse, FoodLogRating } from '@/types/restaurant'

export interface CreateFoodLogData {
  userId: string
  restaurantId?: string
  dishId?: string
  photos?: string[]
  rating?: FoodLogRating
  diary?: string
  calories?: number
}

/** 上传单张图片到 MinIO */
export function uploadImage(filePath: string): Promise<{ url: string }> {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: `${API_BASE_URL}/api/upload`,
      filePath,
      name: 'file',
      timeout: 30000,
      success: (res) => {
        try {
          const data = JSON.parse(res.data)
          if (data.code === 0) {
            resolve(data.data)
          } else {
            uni.showToast({ title: data.message || '上传失败', icon: 'none' })
            reject(new Error(data.message || '上传失败'))
          }
        } catch {
          reject(new Error('上传响应解析失败'))
        }
      },
      fail: (err) => {
        const rawMsg = err?.errMsg || ''
        const message = rawMsg.includes('timeout') || rawMsg.includes('超时')
          ? '图片上传超时，请重试'
          : rawMsg || '图片上传失败'
        uni.showToast({ title: message, icon: 'none' })
        reject(new Error(message))
      },
    })
  })
}

/** 创建食记 */
export function createFoodLog(data: CreateFoodLogData): Promise<FoodLog> {
  return post<FoodLog>('/api/food-logs', data)
}

/** 查询食记列表 */
export function getFoodLogs(params: {
  userId?: string
  restaurantId?: string
  page?: number
  pageSize?: number
}): Promise<FoodLogListResponse> {
  return get<FoodLogListResponse>('/api/food-logs', params)
}

/** 删除食记 */
export function deleteFoodLog(id: string) {
  return request({ url: `/api/food-logs/${id}`, method: 'DELETE' })
}
