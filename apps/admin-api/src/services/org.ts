import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { bump, getDb, isUniqueViolation, rethrow } from '../repositories/db.js'
import { auditLog } from './audit.js'

export async function listOrgs() {
  return getDb().orgInstitution.findMany({ where: { deleted: false }, orderBy: [{ sortNo: 'asc' }, { id: 'asc' }] })
}

export async function createOrg(input: {
  parentId?: string
  orgType: string
  code: string
  name: string
  shortName?: string
  contactName?: string
  phone?: string
  address?: string
  sortNo?: number
}) {
  if (input.orgType === 'group') throw new ApiError(400, '集团节点只能有一个')
  const duplicated = await getDb().orgInstitution.findFirst({ where: { code: input.code, deleted: false } })
  if (duplicated) throw new ApiError(409, `机构编码 ${input.code} 已存在，请更换编码`)
  try {
    const row = await getDb().orgInstitution.create({
      data: {
        parentId: input.parentId ? BigInt(input.parentId) : null,
        orgType: input.orgType,
        code: input.code,
        name: input.name,
        shortName: input.shortName,
        contactName: input.contactName,
        phone: input.phone,
        address: input.address,
        sortNo: input.sortNo ?? 0,
        status: 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'org', action: 'create', bizType: 'org', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, `机构编码 ${input.code} 已存在，请更换编码`)
    rethrow(error)
  }
}

export async function updateOrg(id: bigint, version: number, input: Record<string, unknown>) {
  const current = await getDb().orgInstitution.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '机构不存在')
  if (current.orgType === 'group' && input.status === 'disabled') throw new ApiError(400, '集团节点不能停用')
  await bump(getDb().orgInstitution.updateMany, id, version, {
    ...input,
    parentId: typeof input.parentId === 'string' ? BigInt(input.parentId) : input.parentId,
    updatedBy: actor().userId,
  })
  await auditLog({ module: 'org', action: 'edit', bizType: 'org', bizId: id, summary: '更新机构' })
  return getDb().orgInstitution.findFirst({ where: { id } })
}
