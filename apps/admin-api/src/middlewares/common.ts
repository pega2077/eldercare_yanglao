import type { NextFunction, Request, Response } from 'express'
import type { ZodType } from 'zod'
import { actor, runWithActor, type DataScope } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { verifyToken } from '../services/auth-tokens.js'
import { loadAccess } from '../services/access.js'
import { getDb } from '../repositories/db.js'

export function asyncHandler(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next)
  }
}

export function validate(schema: ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse({ body: req.body, query: req.query, params: req.params })
    if (!parsed.success) {
      next(new ApiError(400, parsed.error.issues[0]?.message ?? '参数错误'))
      return
    }
    res.locals.input = parsed.data
    next()
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('authorization')
  if (!header?.startsWith('Bearer ')) {
    next(new ApiError(401, '未登录'))
    return
  }
  try {
    const payload = verifyToken(header.slice(7), 'access')
    res.locals.userId = BigInt(payload.sub)
    next()
  } catch (error) {
    next(error)
  }
}

export function requireOrg(req: Request, res: Response, next: NextFunction): void {
  const raw = req.header('x-org-id')
  if (!raw || !/^\d+$/.test(raw)) {
    next(new ApiError(400, '缺少当前机构'))
    return
  }
  const userId = res.locals.userId as bigint
  const orgId = BigInt(raw)
  getDb()
    .sysUser.findFirst({ where: { id: userId, deleted: false } })
    .then(async (user) => {
      if (!user || user.status !== 'enabled') throw new ApiError(401, '账号已停用')
      const access = await loadAccess(userId, orgId)
      const actor = {
        userId,
        orgId,
        dataScope: access.dataScope as DataScope,
        employeeId: access.employeeId,
        permissions: new Set(access.permissions),
        ip: req.ip ?? null,
      }
      runWithActor(actor, () => next())
    })
    .catch(next)
}

export function requirePermission(code: string) {
  return (_req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!actor().permissions.has(code)) {
        next(new ApiError(403, '没有权限'))
        return
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
