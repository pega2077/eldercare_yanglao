import axios from 'axios'
import type { ApiResponse } from '@yanglao/shared'

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL || '' })

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  const orgId = localStorage.getItem('orgId')
  if (token) config.headers.Authorization = `Bearer ${token}`
  if (orgId) config.headers['X-Org-Id'] = orgId
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<{ message?: string; code?: number }>(error)) {
      const message = error.response?.data?.message
      const status = error.response?.status ?? error.response?.data?.code ?? 0
      if (message) return Promise.reject(new ApiError(message, status))
    }
    return Promise.reject(error instanceof Error ? error : new Error('请求失败'))
  },
)

export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409
}

export async function apiGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await http.get<ApiResponse<T>>(url, { params })
  if (response.data.code !== 0) throw new ApiError(response.data.message, response.data.code)
  return response.data.data
}

export async function apiUpload<T>(url: string, body: FormData): Promise<T> {
  const response = await http.post<ApiResponse<T>>(url, body)
  if (response.data.code !== 0) throw new ApiError(response.data.message, response.data.code)
  return response.data.data
}

export async function apiSend<T>(method: 'post' | 'patch' | 'put' | 'delete', url: string, body?: unknown): Promise<T> {
  const response = await http.request<ApiResponse<T>>({ method, url, data: body })
  if (response.data.code !== 0) throw new ApiError(response.data.message, response.data.code)
  return response.data.data
}
