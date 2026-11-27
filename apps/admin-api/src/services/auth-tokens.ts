import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { env } from '../config/env.js'
import { ApiError } from '../lib/errors.js'

const revoked = new Set<string>()

interface TokenBody {
  sub: string
  jti: string
  type: 'access' | 'refresh'
}

function sign(userId: bigint, type: 'access' | 'refresh'): string {
  const secret = type === 'access' ? env.JWT_SECRET : env.JWT_REFRESH_SECRET
  const expiresIn = type === 'access' ? '2h' : '7d'
  return jwt.sign({ sub: userId.toString(), jti: randomUUID(), type }, secret, { expiresIn })
}

export function signAccess(userId: bigint): string {
  return sign(userId, 'access')
}

export function signRefresh(userId: bigint): string {
  return sign(userId, 'refresh')
}

export function verifyToken(token: string, type: 'access' | 'refresh'): TokenBody {
  try {
    const secret = type === 'access' ? env.JWT_SECRET : env.JWT_REFRESH_SECRET
    const payload = jwt.verify(token, secret) as TokenBody
    if (payload.type !== type || revoked.has(payload.jti)) throw new ApiError(401, '登录已失效')
    return payload
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(401, '登录已失效')
  }
}

export function revokeToken(token: string, type: 'access' | 'refresh'): void {
  try {
    const payload = verifyToken(token, type)
    revoked.add(payload.jti)
  } catch {
    return
  }
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export function checkPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}
