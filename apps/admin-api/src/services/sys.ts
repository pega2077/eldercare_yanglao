import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { changed, removed } from '../lib/revise.js'
import { getDb, isUniqueViolation, rethrow, transaction } from '../repositories/db.js'
import { auditLog } from './audit.js'
import { clearPermissionCache, invalidateUserPermissions } from './access.js'
import { hashPassword } from './auth-tokens.js'

function pageArgs(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize }
}

export async function listUsers(query: { page: number; pageSize: number; keyword?: string }) {
  const where = {
    deleted: false,
    ...(query.keyword ? { OR: [{ username: { contains: query.keyword } }, { displayName: { contains: query.keyword } }] } : {}),
    orgScopes: actor().dataScope === 'group' ? undefined : { some: { orgId: actor().orgId, deleted: false } },
  }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.sysUser.count({ where }),
    db.sysUser.findMany({
      where,
      ...pageArgs(query.page, query.pageSize),
      orderBy: { id: 'desc' },
      include: { orgScopes: { where: { deleted: false } }, userRoles: { where: { deleted: false } } },
    }),
  ])
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    list: list.map(({ passwordHash: _password, ...user }) => user),
  }
}

export async function createUser(input: {
  username: string
  password: string
  displayName: string
  phone?: string
  email?: string
  employeeId?: string
  defaultOrgId?: string
  orgIds: string[]
  roleIds: string[]
}) {
  try {
    const row = await transaction(async (db) => {
      const user = await db.sysUser.create({
        data: {
          username: input.username,
          passwordHash: await hashPassword(input.password),
          displayName: input.displayName,
          phone: input.phone,
          email: input.email,
          employeeId: input.employeeId ? BigInt(input.employeeId) : null,
          defaultOrgId: input.defaultOrgId ? BigInt(input.defaultOrgId) : actor().orgId,
          status: 'enabled',
          createdBy: actor().userId,
        },
      })
      for (const orgId of input.orgIds) {
        await db.sysUserOrgScope.create({ data: { userId: user.id, orgId: BigInt(orgId), createdBy: actor().userId } })
      }
      for (const roleId of input.roleIds) {
        await db.sysUserRole.create({
          data: { userId: user.id, roleId: BigInt(roleId), orgId: actor().orgId, createdBy: actor().userId },
        })
      }
      return user
    })
    await auditLog({ module: 'sys', action: 'create', bizType: 'user', bizId: row.id, summary: row.username })
    return { id: row.id }
  } catch (error) {
    rethrow(error)
  }
}

export async function updateUser(id: bigint, input: {
  displayName?: string
  phone?: string
  email?: string
  status?: string
  employeeId?: string | null
  defaultOrgId?: string | null
  orgIds?: string[]
  roleIds?: string[]
  version: number
}) {
  const db = getDb()
  const result = await db.sysUser.updateMany({
    where: { id, version: input.version, deleted: false },
    data: {
      displayName: input.displayName,
      phone: input.phone,
      email: input.email,
      status: input.status,
      employeeId: input.employeeId === undefined ? undefined : input.employeeId ? BigInt(input.employeeId) : null,
      defaultOrgId: input.defaultOrgId === undefined ? undefined : input.defaultOrgId ? BigInt(input.defaultOrgId) : null,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  if (input.orgIds) {
    await db.sysUserOrgScope.updateMany({ where: { userId: id }, data: { deleted: true } })
    for (const orgId of input.orgIds) {
      await db.sysUserOrgScope.upsert({
        where: { userId_orgId: { userId: id, orgId: BigInt(orgId) } },
        update: { deleted: false },
        create: { userId: id, orgId: BigInt(orgId), createdBy: actor().userId },
      })
    }
  }
  if (input.roleIds) {
    await db.sysUserRole.updateMany({ where: { userId: id, orgId: actor().orgId }, data: { deleted: true } })
    for (const roleId of input.roleIds) {
      await db.sysUserRole.upsert({
        where: { userId_roleId_orgId: { userId: id, roleId: BigInt(roleId), orgId: actor().orgId } },
        update: { deleted: false },
        create: { userId: id, roleId: BigInt(roleId), orgId: actor().orgId, createdBy: actor().userId },
      })
    }
  }
  invalidateUserPermissions(id)
  await auditLog({ module: 'sys', action: 'edit', bizType: 'user', bizId: id, summary: '更新用户' })
  return db.sysUser.findFirst({ where: { id }, select: { id: true, username: true, displayName: true, status: true, version: true } })
}

export async function resetPassword(id: bigint, password: string) {
  await getDb().sysUser.update({ where: { id }, data: { passwordHash: await hashPassword(password), updatedBy: actor().userId } })
  invalidateUserPermissions(id)
  await auditLog({ module: 'sys', action: 'reset-password', bizType: 'user', bizId: id, summary: '重置密码' })
}

export async function listRoles() {
  const current = actor()
  return getDb().sysRole.findMany({
    where: { deleted: false, OR: [{ orgId: null }, { orgId: current.orgId }] },
    orderBy: { id: 'asc' },
    include: { rolePermissions: { where: { deleted: false } } },
  })
}

export async function createRole(input: { code: string; name: string; dataScope: string; remark?: string; template?: boolean }) {
  try {
    const row = await getDb().sysRole.create({
      data: {
        orgId: input.template ? null : actor().orgId,
        code: input.code,
        name: input.name,
        dataScope: input.dataScope,
        remark: input.remark,
        status: 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'sys', action: 'create', bizType: 'role', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function copyRole(id: bigint, input: { code: string; name: string }) {
  const source = await getDb().sysRole.findFirst({
    where: { id, deleted: false },
    include: { rolePermissions: { where: { deleted: false } } },
  })
  if (!source || source.orgId !== null) throw new ApiError(400, '只能复制集团模板角色')
  const duplicated = await getDb().sysRole.findFirst({ where: { orgId: actor().orgId, code: input.code, deleted: false } })
  if (duplicated) throw new ApiError(409, `角色编码 ${input.code} 已存在`)
  try {
    const row = await transaction(async (db) => {
      const created = await db.sysRole.create({
        data: {
          orgId: actor().orgId,
          code: input.code,
          name: input.name,
          dataScope: source.dataScope,
          remark: source.remark,
          status: 'enabled',
          createdBy: actor().userId,
        },
      })
      for (const permission of source.rolePermissions) {
        await db.sysRolePermission.create({
          data: { roleId: created.id, permissionId: permission.permissionId, createdBy: actor().userId },
        })
      }
      return created
    })
    await auditLog({ module: 'sys', action: 'create', bizType: 'role', bizId: row.id, summary: `复制角色 ${source.name}` })
    return row
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, `角色编码 ${input.code} 已存在`)
    rethrow(error)
  }
}

export async function updateRole(id: bigint, version: number, input: { name?: string; dataScope?: string; status?: string; remark?: string }) {
  const result = await getDb().sysRole.updateMany({
    where: { id, version, deleted: false },
    data: { ...input, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  clearPermissionCache()
  await auditLog({ module: 'sys', action: 'edit', bizType: 'role', bizId: id, summary: '更新角色' })
  return getDb().sysRole.findFirst({ where: { id } })
}

export async function setRolePermissions(id: bigint, permissionIds: string[]) {
  await transaction(async (db) => {
    await db.sysRolePermission.updateMany({ where: { roleId: id }, data: { deleted: true } })
    for (const permissionId of permissionIds) {
      await db.sysRolePermission.upsert({
        where: { roleId_permissionId: { roleId: id, permissionId: BigInt(permissionId) } },
        update: { deleted: false },
        create: { roleId: id, permissionId: BigInt(permissionId), createdBy: actor().userId },
      })
    }
  })
  clearPermissionCache()
  await auditLog({ module: 'sys', action: 'grant', bizType: 'role', bizId: id, summary: '更新角色权限' })
}

export async function listPermissions() {
  return getDb().sysPermission.findMany({ where: { deleted: false }, orderBy: { sortNo: 'asc' } })
}

export async function exportList(input: { module: string; reason: string; code: string }) {
  const reason = requireReason(input.reason, '导出必须填写原因')
  if (!actor().permissions.has(input.code)) throw new ApiError(403, '没有权限')
  await auditLog({ module: input.module, action: 'export', bizType: 'list', summary: input.module, reason })
  return true
}

export async function listLogs(query: { page: number; pageSize: number; module?: string; from?: string; to?: string }) {
  const createdAt = query.from || query.to
    ? { gte: query.from ? new Date(query.from) : undefined, lte: query.to ? new Date(query.to) : undefined }
    : undefined
  const where = {
    ...(actor().dataScope === 'group' ? {} : { orgId: actor().orgId }),
    ...(query.module ? { module: query.module } : {}),
    ...(createdAt ? { createdAt } : {}),
  }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.sysOperationLog.count({ where }),
    db.sysOperationLog.findMany({ where, ...pageArgs(query.page, query.pageSize), orderBy: { createdAt: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

export async function listDictTypes() {
  return getDb().sysDictType.findMany({
    where: { deleted: false, OR: [{ orgId: null }, { orgId: actor().orgId }] },
    include: { items: { where: { deleted: false }, orderBy: { sortNo: 'asc' } } },
    orderBy: { code: 'asc' },
  })
}

export async function createDictType(input: { code: string; name: string; remark?: string }) {
  try {
    const row = await getDb().sysDictType.create({
      data: { orgId: actor().orgId, code: input.code, name: input.name, remark: input.remark, createdBy: actor().userId },
    })
    await auditLog({ module: 'sys', action: 'create', bizType: 'dict', bizId: row.id, summary: row.code })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function createDictItem(input: { typeId: string; itemCode: string; itemLabel: string; sortNo?: number }) {
  const row = await getDb().sysDictItem.create({
    data: {
      typeId: BigInt(input.typeId),
      orgId: actor().orgId,
      itemCode: input.itemCode,
      itemLabel: input.itemLabel,
      sortNo: input.sortNo ?? 0,
      status: 'enabled',
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'sys', action: 'create', bizType: 'dict-item', bizId: row.id, summary: row.itemCode })
  return row
}

export async function updateDictType(id: bigint, version: number, input: { name?: string; remark?: string }) {
  const current = await getDb().sysDictType.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '字典不存在')
  if (current.orgId != null && current.orgId !== actor().orgId) throw new ApiError(403, '不能修改其他机构的字典')
  const result = await getDb().sysDictType.updateMany({
    where: { id, version, deleted: false },
    data: { name: input.name, remark: input.remark, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'sys', action: 'edit', bizType: 'dict', bizId: id, summary: '更新字典类型' })
  return getDb().sysDictType.findFirst({ where: { id } })
}

export async function deleteDictType(id: bigint) {
  const current = await getDb().sysDictType.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '字典不存在')
  if (current.orgId == null) throw new ApiError(400, '系统字典不能删除')
  if (current.orgId !== actor().orgId) throw new ApiError(403, '不能删除其他机构的字典')
  const items = await getDb().sysDictItem.count({ where: { typeId: id, deleted: false } })
  if (items > 0) throw new ApiError(400, '字典类型下仍有字典项，不能删除')
  const result = await getDb().sysDictType.updateMany({
    where: { id, deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'sys', action: 'delete', bizType: 'dict', bizId: id, summary: '删除字典类型' })
}

export async function updateDictItem(id: bigint, version: number, input: { itemLabel?: string; sortNo?: number; status?: string }) {
  const current = await getDb().sysDictItem.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '字典项不存在')
  if (current.orgId != null && current.orgId !== actor().orgId) throw new ApiError(403, '不能修改其他机构的字典项')
  const result = await getDb().sysDictItem.updateMany({
    where: { id, version, deleted: false },
    data: { itemLabel: input.itemLabel, sortNo: input.sortNo, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'sys', action: 'edit', bizType: 'dict-item', bizId: id, summary: '更新字典项' })
  return getDb().sysDictItem.findFirst({ where: { id } })
}

export async function deleteDictItem(id: bigint) {
  const current = await getDb().sysDictItem.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '字典项不存在')
  if (current.orgId == null) throw new ApiError(400, '系统字典不能删除')
  if (current.orgId !== actor().orgId) throw new ApiError(403, '不能删除其他机构的字典项')
  const result = await getDb().sysDictItem.updateMany({
    where: { id, deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'sys', action: 'delete', bizType: 'dict-item', bizId: id, summary: '删除字典项' })
}
