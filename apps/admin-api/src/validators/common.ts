import { z } from 'zod'

export const idParam = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, '编号不正确') }),
})

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  keyword: z.string().optional(),
  group: z.string().optional(),
})

export const reasonBody = z.object({
  reason: z.string().trim().min(1, '请填写原因'),
})

export function withPage(extra?: z.ZodRawShape) {
  return z.object({
    query: pageQuery.extend(extra ?? {}),
  })
}
