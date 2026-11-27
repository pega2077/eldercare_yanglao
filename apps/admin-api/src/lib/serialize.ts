function isDecimal(value: object): value is { toFixed: (digits?: number) => string } {
  const candidate = value as { toFixed?: unknown; s?: unknown; d?: unknown }
  return typeof candidate.toFixed === 'function' && typeof candidate.s === 'number' && Array.isArray(candidate.d)
}

export function serialize(value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString()
  if (value instanceof Date) return value.toISOString()
  if (value && typeof value === 'object' && isDecimal(value)) return value.toFixed()
  if (Array.isArray(value)) return value.map(serialize)
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) output[key] = serialize(item)
    return output
  }
  return value
}

export function maskIdCard(value: string | null | undefined): string | null {
  if (!value) return value ?? null
  if (value.length <= 8) return '****'
  return `${value.slice(0, 3)}********${value.slice(-4)}`
}

export function maskPhone(value: string | null | undefined): string | null {
  if (!value) return value ?? null
  if (value.length <= 7) return '****'
  return `${value.slice(0, 3)}****${value.slice(-4)}`
}
