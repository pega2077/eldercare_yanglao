import cors from 'cors'
import express from 'express'
import path from 'node:path'
import { env } from './config/env.js'
import { errorHandler } from './middlewares/error.js'
import { api } from './routes/index.js'

export function createApp() {
  const app = express()
  app.use(cors({ origin: env.CORS_ORIGIN, allowedHeaders: ['Content-Type', 'Authorization', 'X-Org-Id'] }))
  app.use(express.json({ limit: '2mb' }))
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)))
  app.get('/api/health', (_req, res) => res.json({ code: 0, message: 'ok', data: { ok: true } }))
  app.use('/api', api)
  app.use(errorHandler)
  return app
}
