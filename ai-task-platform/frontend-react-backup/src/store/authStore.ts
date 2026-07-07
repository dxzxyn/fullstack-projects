import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '../lib/api'

// 用户类型定义
interface User {
  id: string
  email: string
  username: string
  role: string
  avatar?: string
}

// 认证状态类型
interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  
  // Actions
  setUser: (user: User | null) => void
  setToken: (token: string | null) => void
  login: (email: string, password: string) => Promise<void>
  register: (email: string, username: string, password: string) => Promise<void>
  logout: () => void
  checkAuth: () => boolean
  initializeAuth: () => void
  updateUser: (userData: Partial<User>) => void
}

// 创建认证状态管理
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: true, // 初始为 true，等待 initializeAuth 完成

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      
      setToken: (token) => {
        set({ token })
        if (token) {
          localStorage.setItem('token', token)
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
        } else {
          localStorage.removeItem('token')
          delete api.defaults.headers.common['Authorization']
        }
      },

      login: async (email, password) => {
        set({ isLoading: true })
        try {
          const response = await api.post('/auth/login', { email, password })
          const { user, token } = response.data.data
          
          get().setToken(token)
          set({ user, isAuthenticated: true, isLoading: false })
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      register: async (email, username, password) => {
        set({ isLoading: true })
        try {
          const response = await api.post('/auth/register', { 
            email, 
            username, 
            password 
          })
          const { user, token } = response.data.data
          
          get().setToken(token)
          set({ user, isAuthenticated: true, isLoading: false })
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      logout: () => {
        get().setToken(null)
        set({ user: null, isAuthenticated: false })
        // 可选：调用后端登出接口
        api.post('/auth/logout').catch(() => {})
      },

      checkAuth: () => {
        const token = localStorage.getItem('token')
        if (token && !get().isAuthenticated) {
          get().setToken(token)
          // 可以在这里添加验证token有效性的逻辑
          return true
        }
        return get().isAuthenticated
      },

      initializeAuth: () => {
        set({ isLoading: true })
        const token = localStorage.getItem('token')
        if (token) {
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
          set({ token, isAuthenticated: true, isLoading: false })
          // 可选：获取当前用户信息
          // get().fetchCurrentUser()
        } else {
          set({ isLoading: false })
        }
      },

      updateUser: (userData) => {
        const currentUser = get().user
        if (currentUser) {
          set({ user: { ...currentUser, ...userData } })
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ 
        user: state.user, 
        token: state.token
        // 不持久化 isAuthenticated，由 initializeAuth 统一设置
      }),
      onRehydrateStorage: () => (state, error) => {
        // 不在此处修改认证状态，避免与 initializeAuth 竞争导致闪烁
        // 所有认证初始化统一由 App.tsx 的 useEffect -> initializeAuth 处理
        if (error) {
          console.error('Auth storage rehydration failed:', error)
        }
      }
    }
  )
)
