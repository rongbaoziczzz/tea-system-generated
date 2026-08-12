import axios from 'axios'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { runtimeConfig } from '@/config/runtime'

export const http = axios.create({
  baseURL: runtimeConfig.apiBaseUrl,
  timeout: runtimeConfig.apiTimeoutMs,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)
  if (token) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN)
      localStorage.removeItem(STORAGE_KEYS.AUTH_USER)
      window.dispatchEvent(new CustomEvent('tea-auth-expired'))
    }
    return Promise.reject(error)
  }
)

export const unwrapResponse = (response) => {
  if (response?.data?.data !== undefined) return response.data.data
  if (response?.data !== undefined) return response.data
  return null
}

export const getApiErrorMessage = (error, fallback = '请求失败，请稍后重试') => {
  const serverMessage = String(error?.response?.data?.message || '').trim()
  if (serverMessage) return serverMessage
  if (error?.code === 'ECONNABORTED') return '请求超时，请检查服务状态后重试'
  if (!error?.response) return '无法连接数据服务，请确认后台服务已经启动'
  return fallback
}
