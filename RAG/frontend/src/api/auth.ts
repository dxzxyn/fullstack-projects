import request from './request'
import type { LoginForm, LoginResponse, UserInfo, ChangePasswordForm } from '@/types/user'

// 登录
export const login = (data: LoginForm): Promise<LoginResponse> => {
  return request.post('/v1/auth/login', data)
}

// 刷新token - 使用header传递refresh_token
export const refreshToken = (refreshToken: string): Promise<LoginResponse> => {
  return request.post('/v1/auth/refresh', {}, {
    headers: {
      'Authorization': `Bearer ${refreshToken}`
    }
  })
}

// 登出
export const logout = (): Promise<void> => {
  return request.post('/v1/auth/logout')
}

// 获取当前用户信息
export const getUserInfo = (): Promise<UserInfo> => {
  return request.get('/v1/auth/me')
}

// 修改密码
export const changePassword = (data: ChangePasswordForm): Promise<void> => {
  return request.post('/v1/auth/change-password', data)
}
