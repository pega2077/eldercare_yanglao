import type { Response } from 'express'
import { serialize } from './serialize.js'

export function ok<T>(res: Response, data: T, message = 'ok'): void {
  res.json({ code: 0, message, data: serialize(data) })
}
