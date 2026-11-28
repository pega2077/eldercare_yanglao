import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { ApiError } from '../lib/errors.js'
import { rethrow } from '../repositories/db.js'

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let current = error
  try {
    rethrow(error)
  } catch (mapped) {
    current = mapped
  }
  if (current instanceof multer.MulterError) {
    const message = current.code === 'LIMIT_FILE_SIZE' ? '文件不能超过 20MB' : '上传失败'
    res.status(400).json({ code: 400, message, data: null })
    return
  }
  if (current instanceof ApiError) {
    res.status(current.status).json({ code: current.status, message: current.message, data: null })
    return
  }
  console.error(current)
  res.status(500).json({ code: 500, message: '服务器错误', data: null })
}
