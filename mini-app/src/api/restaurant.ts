import { get } from './request'
import type { Restaurant, RestaurantListResponse, RestaurantQueryParams } from '@/types/restaurant'

/** 获取餐厅列表 */
export function getRestaurantList(params: RestaurantQueryParams): Promise<RestaurantListResponse> {
  return get<RestaurantListResponse>('/api/restaurants', params)
}

/** 获取餐厅详情 */
export function getRestaurantDetail(id: string): Promise<Restaurant> {
  return get<Restaurant>(`/api/restaurants/${id}`)
}
