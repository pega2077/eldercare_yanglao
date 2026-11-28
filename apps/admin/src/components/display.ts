import { DICTS } from '@yanglao/shared'
import dayjs from 'dayjs'

export type CellKind = 'date' | 'datetime' | 'time' | 'month' | 'bool'

export interface CellOptions {
  dict?: string
  kind?: CellKind
  labels?: Record<string, string>
}

const DATE_KINDS = new Set<string>(['date', 'datetime', 'time', 'month'])

function isDateKind(kind: string | undefined): kind is 'date' | 'datetime' | 'time' | 'month' {
  return kind != null && DATE_KINDS.has(kind)
}

function clockOf(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  const matched = String(value).match(/(\d{2}:\d{2})/)
  return matched?.[1]
}

function asDayjs(value: unknown) {
  return dayjs.isDayjs(value) && value.isValid() ? value : null
}

export function formatDate(value: unknown): string {
  if (value == null || value === '') return '-'
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const date = dayjs(text)
  if (!date.isValid()) return '-'
  return date.format('YYYY-MM-DD')
}

export function formatDateTime(value: unknown): string {
  if (value == null || value === '') return '-'
  const date = dayjs(String(value))
  if (!date.isValid()) return '-'
  return date.format('YYYY-MM-DD HH:mm')
}

export function formatFileSize(value: unknown): string {
  const size = Number(value)
  if (!Number.isFinite(size) || size < 0) return '-'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

export function formatTime(value: unknown): string {
  return clockOf(value) ?? '-'
}

export function showCell(value: unknown, options: CellOptions = {}): string {
  if (options.kind === 'bool') {
    if (value == null || value === '') return '-'
    return value === true || value === 'true' || value === 1 || value === '1' ? '是' : '否'
  }
  if (options.kind === 'date' || options.kind === 'month') return formatDate(value)
  if (options.kind === 'datetime') return formatDateTime(value)
  if (options.kind === 'time') return formatTime(value)
  if (options.labels || options.dict) {
    if (value == null || value === '') return '-'
    const code = String(value)
    const custom = options.labels?.[code]
    if (custom) return custom
    const label = options.dict
      ? DICTS.find((item) => item.code === options.dict)?.items.find((item) => item.code === code)?.label
      : undefined
    return label ?? code
  }
  if (value == null || value === '') return ''
  return String(value)
}

export function readDate(value: unknown): string | undefined {
  return asDayjs(value)?.format('YYYY-MM-DD')
}

export function readMonth(value: unknown): string | undefined {
  return asDayjs(value)?.format('YYYY-MM')
}

export function readDateTime(value: unknown): string | undefined {
  return asDayjs(value)?.toISOString()
}

export function readTime(value: unknown): string | undefined {
  return asDayjs(value)?.format('HH:mm')
}

export function toPickerValue(kind: string | undefined, value: unknown) {
  if (!isDateKind(kind)) return value
  if (kind === 'time') {
    const clock = clockOf(value)
    return clock ? dayjs(`2000-01-01T${clock}:00`) : undefined
  }
  if (value == null || value === '') return undefined
  const date = dayjs(String(value))
  if (!date.isValid()) return undefined
  return date
}

export function normalizeForm<T extends { name: string; kind?: string }>(values: Record<string, unknown>, fields: T[]) {
  const payload: Record<string, unknown> = { ...values }
  for (const field of fields) {
    if (!isDateKind(field.kind)) continue
    const current = payload[field.name]
    const next = field.kind === 'datetime'
      ? readDateTime(current)
      : field.kind === 'month'
        ? readMonth(current)
        : field.kind === 'time'
          ? readTime(current)
          : readDate(current)
    if (!next) delete payload[field.name]
    else payload[field.name] = next
  }
  return payload
}

export function fillForm<T extends { name: string; kind?: string }>(row: Record<string, unknown>, fields: T[]) {
  const values: Record<string, unknown> = { ...row }
  for (const field of fields) {
    if (isDateKind(field.kind)) values[field.name] = toPickerValue(field.kind, row[field.name])
  }
  return values
}
