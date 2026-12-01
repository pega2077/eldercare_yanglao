import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../.env') })

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  PORT: z.coerce.number().int().positive(),
  UPLOAD_DIR: z.string().min(1),
  CORS_ORIGIN: z.string().min(1)
    .transform((value) => value.split(',').map((item) => item.trim()).filter((item) => item.length > 0))
    .refine((items) => items.length > 0, { message: 'CORS_ORIGIN 不能为空' }),
  ENABLE_SCHEDULER: z.enum(['true', 'false']).transform((value) => value === 'true'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_PUBLIC_BASE_URL: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
}).superRefine((value, ctx) => {
  if (value.STORAGE_DRIVER !== 's3') return
  const required = ['S3_ENDPOINT', 'S3_REGION', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY', 'S3_PUBLIC_BASE_URL'] as const
  for (const key of required) {
    if (!value[key]) ctx.addIssue({ code: 'custom', message: `${key} 不能为空`, path: [key] })
  }
})

export const env = schema.parse(process.env)
