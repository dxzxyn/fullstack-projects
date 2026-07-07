import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login, getUserInfo as getUserInfoApi, refreshToken } from '@/api/auth'
import type { LoginForm, UserInfo } from '@/types/user'
import { setToken, getToken, removeToken, setRefreshToken, getRefreshToken, removeRefreshToken } from '@/utils/auth'

export const useUserStore = defineStore('user', () => {
  // State
  const token = ref<string>(getToken() || '')
  const refreshTokenValue = ref<string>(getRefreshToken() || '')
  const userInfo = ref<UserInfo | null>(null)
  
  // Getters
  const isLoggedIn = computed(() => !!token.value)
  const isAdmin = computed(() => userInfo.value?.is_superuser || false)
  const username = computed(() => userInfo.value?.username || '')
  
  // Actions
  const initAuth = () => {
    const savedToken = getToken()
    if (savedToken) {
      token.value = savedToken
    }
  }
  
  const loginAction = async (loginForm: LoginForm) => {
    const res = await login(loginForm)
    token.value = res.access_token
    refreshTokenValue.value = res.refresh_token
    userInfo.value = res.user
    
    setToken(res.access_token)
    setRefreshToken(res.refresh_token)
    
    return res
  }
  
  const getUserInfoAction = async () => {
    const res = await getUserInfoApi()
    userInfo.value = res
    return res
  }
  
  const refreshUserToken = async () => {
    const currentRefreshToken = getRefreshToken()
    if (!currentRefreshToken) {
      throw new Error('No refresh token')
    }
    
    const res = await refreshToken(currentRefreshToken)
    token.value = res.access_token
    refreshTokenValue.value = res.refresh_token
    
    setToken(res.access_token)
    setRefreshToken(res.refresh_token)
    
    return res
  }
  
  const logout = () => {
    token.value = ''
    refreshTokenValue.value = ''
    userInfo.value = null
    removeToken()
    removeRefreshToken()
  }
  
  return {
    token,
    userInfo,
    isLoggedIn,
    isAdmin,
    username,
    initAuth,
    loginAction,
    getUserInfoAction,
    refreshUserToken,
    logout
  }
})
