import Cookies from 'js-cookie'

const TOKEN_KEY = 'rag_token'
const REFRESH_TOKEN_KEY = 'rag_refresh_token'

// Cookie配置 - 允许跨域
const cookieOptions = {
  expires: 1, // 默认1天
  path: '/',
  sameSite: 'lax' as const
}

export const getToken = (): string | undefined => {
  return Cookies.get(TOKEN_KEY)
}

export const setToken = (token: string): void => {
  // Token过期时间与后端一致（默认30分钟）
  Cookies.set(TOKEN_KEY, token, { ...cookieOptions, expires: 1 / 48 })
}

export const removeToken = (): void => {
  Cookies.remove(TOKEN_KEY, { path: '/' })
}

export const getRefreshToken = (): string | undefined => {
  return Cookies.get(REFRESH_TOKEN_KEY)
}

export const setRefreshToken = (token: string): void => {
  // Refresh token 7天
  Cookies.set(REFRESH_TOKEN_KEY, token, { ...cookieOptions, expires: 7 })
}

export const removeRefreshToken = (): void => {
  Cookies.remove(REFRESH_TOKEN_KEY, { path: '/' })
}
