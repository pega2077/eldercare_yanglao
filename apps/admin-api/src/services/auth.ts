import { ApiError } from '../lib/errors.js'
import { getDb } from '../repositories/db.js'
import { loadAccess } from './access.js'
import { checkPassword, revokeToken, signAccess, signRefresh, verifyToken } from './auth-tokens.js'

async function orgCards(userId: bigint) {
  const scopes = await getDb().sysUserOrgScope.findMany({
    where: { userId, deleted: false },
    include: { user: false },
  })
  const orgs = await getDb().orgInstitution.findMany({
    where: { id: { in: scopes.map((item) => item.orgId) }, deleted: false },
    orderBy: { sortNo: 'asc' },
  })
  return orgs.map((org) => ({ id: org.id, code: org.code, name: org.name, status: org.status }))
}

export async function login(username: string, password: string) {
  const user = await getDb().sysUser.findFirst({ where: { username, deleted: false } })
  if (!user || user.status !== 'enabled' || !(await checkPassword(password, user.passwordHash))) {
    throw new ApiError(401, '用户名或密码错误')
  }
  await getDb().sysUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
  const orgs = await orgCards(user.id)
  const current = user.defaultOrgId && orgs.some((org) => org.id === user.defaultOrgId) ? user.defaultOrgId : orgs[0]?.id
  const access = current ? await loadAccess(user.id, current) : { permissions: [], dataScope: 'org' as const }
  return {
    accessToken: signAccess(user.id),
    refreshToken: signRefresh(user.id),
    user: { id: user.id, username: user.username, displayName: user.displayName, defaultOrgId: current ?? null },
    orgs,
    permissions: access.permissions,
    dataScope: access.dataScope,
  }
}

export async function refresh(refreshToken: string) {
  const payload = verifyToken(refreshToken, 'refresh')
  const user = await getDb().sysUser.findFirst({ where: { id: BigInt(payload.sub), deleted: false } })
  if (!user || user.status !== 'enabled') throw new ApiError(401, '账号已停用')
  return { accessToken: signAccess(user.id), refreshToken: signRefresh(user.id) }
}

export function logout(accessToken: string | undefined, refreshToken: string | undefined) {
  if (accessToken?.startsWith('Bearer ')) revokeToken(accessToken.slice(7), 'access')
  else if (accessToken) revokeToken(accessToken, 'access')
  if (refreshToken) revokeToken(refreshToken, 'refresh')
}

export async function me(userId: bigint, orgId: bigint | null) {
  const user = await getDb().sysUser.findFirst({ where: { id: userId, deleted: false } })
  if (!user || user.status !== 'enabled') throw new ApiError(401, '账号已停用')
  const orgs = await orgCards(userId)
  const access = orgId ? await loadAccess(userId, orgId) : { permissions: [] as string[], dataScope: 'org' as const, employeeId: user.employeeId }
  return {
    user: { id: user.id, username: user.username, displayName: user.displayName, defaultOrgId: user.defaultOrgId, employeeId: user.employeeId },
    orgs,
    permissions: access.permissions,
    dataScope: access.dataScope,
    employeeId: 'employeeId' in access ? access.employeeId : user.employeeId,
  }
}
