import { ApiError } from './errors.js'

export function toId(value: string): bigint {
  return BigInt(value)
}

export function dayStamp(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}${month}${day}`
}

export function parseDate(value: string): Date {
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) throw new ApiError(400, '日期不正确')
  return date
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function periodOf(date: Date): string {
  return date.toISOString().slice(0, 7)
}
