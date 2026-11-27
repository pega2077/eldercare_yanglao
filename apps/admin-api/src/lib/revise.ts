import { ApiError } from './errors.js'

export function changed(count: number): void {
  if (count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
}

export function removed(count: number): void {
  if (count === 0) throw new ApiError(404, '数据不存在')
}

export function blocked(used: number, message: string): void {
  if (used > 0) throw new ApiError(400, message)
}
