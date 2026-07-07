// 用户相关类型定义

export interface UserInfo {
  id: string
  username: string
  email: string
  full_name?: string
  avatar_url?: string
  status: 'active' | 'inactive' | 'suspended' | 'pending'
  is_superuser: boolean
  created_at: string
  updated_at?: string
  last_login?: string
  roles: Role[]
}

export interface Role {
  id: string
  name: string
  description?: string
  permissions: Permission[]
  created_at: string
  updated_at?: string
}

export interface Permission {
  id: string
  code: string
  name: string
  description?: string
  resource_type?: string
  action?: string
}

export interface LoginForm {
  username: string
  password: string
}

export interface LoginResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
  user: UserInfo
}

export interface ChangePasswordForm {
  old_password: string
  new_password: string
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
