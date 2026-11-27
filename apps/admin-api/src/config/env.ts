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
  CORS_ORIGIN: z.string().min(1),
  ENABLE_SCHEDULER: z.enum(['true', 'false']).transform((value) => value === 'true'),
})

export const env = schema.parse(process.env)
