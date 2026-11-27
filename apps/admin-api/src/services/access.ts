import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { getDb } from '../repositories/db.js'

const cache = new Map<string, { permissions: string[]; dataScope: 'self' | 'org' | 'group'; employeeId: bigint | null }>()

export function invalidateOrgPermissions(orgId: bigint): void {
  for (const key of cache.keys()) {
    if (key.endsWith(`:${orgId}`)) cache.delete(key)
  }
}

export function clearPermissionCache(): void {
  cache.clear()
}

export function invalidateUserPermissions(userId: bigint): void {
  for (const key of cache.keys()) {
    if (key.startsWith(`${userId}:`)) cache.delete(key)
  }
}

export async function loadAccess(userId: bigint, orgId: bigint) {
  const key = `${userId}:${orgId}`
  const cached = cache.get(key)
  if (cached) return cached
  const db = getDb()
  const scope = await db.sysUserOrgScope.findFirst({ where: { userId, orgId, deleted: false } })
  if (!scope) throw new ApiError(403, '无权访问该机构')
  const links = await db.sysUserRole.findMany({
    where: { userId, orgId, deleted: false, role: { deleted: false, status: 'enabled' } },
    include: { role: { include: { rolePermissions: { where: { deleted: false }, include: { permission: true } } } } },
  })
  const permissions = new Set<string>()
  let dataScope: 'self' | 'org' | 'group' = 'self'
  const rank = { self: 1, org: 2, group: 3 }
  for (const link of links) {
    if (rank[link.role.dataScope as 'self' | 'org' | 'group'] > rank[dataScope]) {
      dataScope = link.role.dataScope as 'self' | 'org' | 'group'
    }
    for (const item of link.role.rolePermissions) {
      if (!item.permission.deleted && item.permission.status === 'enabled') permissions.add(item.permission.code)
    }
  }
  const user = await db.sysUser.findFirst({ where: { id: userId, deleted: false } })
  const loaded = {
    permissions: [...permissions],
    dataScope,
    employeeId: user?.employeeId ?? null,
  }
  cache.set(key, loaded)
  return loaded
}

export async function assertOrgWritable(): Promise<void> {
  const current = actor()
  const org = await getDb().orgInstitution.findFirst({ where: { id: current.orgId, deleted: false } })
  if (!org || org.status === 'disabled') throw new ApiError(403, '机构已停用，不能新增业务')
}

export function assertSelfEmployee(): bigint {
  const current = actor()
  if (current.dataScope !== 'self') return current.employeeId ?? 0n
  if (!current.employeeId) throw new ApiError(403, '当前账号未绑定员工')
  return current.employeeId
}
