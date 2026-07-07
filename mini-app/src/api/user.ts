import { get, put } from './request'

export interface UserProfile {
  id: string
  nickname: string | null
  avatar: string | null
  dailyCalorieGoal: number | null
  stats: {
    favoriteCount: number
    foodLogCount: number
    todayCalories: number
    totalPoints: number
  }
  achievements: {
    code: string
    name: string
    description: string
    icon: string | null
    unlockedAt: string
  }[]
  recentPoints: {
    id: string
    points: number
    action: string
    description: string | null
    createdAt: string
  }[]
}

export interface UpdateUserData {
  nickname?: string
  avatar?: string
  dailyCalorieGoal?: number
}

/** 获取用户档案 */
export function getUserProfile(userId: string): Promise<UserProfile> {
  return get<UserProfile>('/api/users/me', { userId })
}

/** 更新用户档案 */
export function updateUserProfile(userId: string, data: UpdateUserData): Promise<UserProfile> {
  return put<UserProfile>('/api/users/me', data, { params: { userId } })
}

/** 获取用户成就列表 */
export function getUserAchievements(userId: string) {
  return get(`/api/users/${userId}/achievements`)
}
