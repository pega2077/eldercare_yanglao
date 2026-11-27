import type { NextFunction, Request, Response } from 'express'
import { ApiError } from '../lib/errors.js'
import { rethrow } from '../repositories/db.js'

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let current = error
  try {
    rethrow(error)
  } catch (mapped) {
    current = mapped
  }
  if (current instanceof ApiError) {
    res.status(current.status).json({ code: current.status, message: current.message, data: null })
    return
  }
  console.error(current)
  res.status(500).json({ code: 500, message: '服务器错误', data: null })
}
