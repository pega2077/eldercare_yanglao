import { AsyncLocalStorage } from 'node:async_hooks'
import { ApiError } from './errors.js'

export type DataScope = 'self' | 'org' | 'group'

export interface Actor {
  userId: bigint
  orgId: bigint
  dataScope: DataScope
  employeeId: bigint | null
  permissions: Set<string>
  ip: string | null
}

const storage = new AsyncLocalStorage<Actor>()

export function runWithActor<T>(actor: Actor, fn: () => T): T {
  return storage.run(actor, fn)
}

export function actor(): Actor {
  const current = storage.getStore()
  if (!current) throw new ApiError(401, '未登录')
  return current
}

export function hasPerm(code: string): boolean {
  return actor().permissions.has(code)
}
