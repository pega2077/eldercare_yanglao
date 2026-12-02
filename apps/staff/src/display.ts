import { DICTS } from '@yanglao/shared'
import dayjs from 'dayjs'

export function label(dict: string, code: unknown): string {
  if (code == null || code === '') return '-'
  const found = DICTS.find((item) => item.code === dict)?.items.find((item) => item.code === String(code))
  return found?.label ?? String(code)
}

export function when(value: unknown): string {
  if (value == null || value === '') return '-'
  const date = dayjs(String(value))
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : '-'
}

export function dayText(value: unknown): string {
  if (value == null || value === '') return '-'
  const date = dayjs(String(value))
  return date.isValid() ? date.format('YYYY-MM-DD') : '-'
}

export function clock(value: unknown): string {
  if (value == null || value === '') return '-'
  const matched = String(value).match(/(\d{2}):(\d{2})/)
  return matched ? `${matched[1]}:${matched[2]}` : '-'
}

export function text(value: unknown): string {
  if (value == null || value === '') return '-'
  return String(value)
}
