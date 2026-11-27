import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { getDb, nextBizNo, type Db } from '../repositories/db.js'

export async function groupIdOf(orgId: bigint): Promise<bigint> {
  const org = await getDb().orgInstitution.findFirst({ where: { id: orgId, deleted: false } })
  if (!org) throw new ApiError(404, '机构不存在')
  if (org.orgType === 'group') return org.id
  if (!org.parentId) throw new ApiError(400, '机构未挂到集团')
  return org.parentId
}

export async function allocateNo(db: Db, prefix: string, readLatest: (head: string) => Promise<string | null>): Promise<string> {
  const head = `${prefix}${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`
  return nextBizNo(db, prefix, await readLatest(head))
}

export function currentOrg(): bigint {
  return actor().orgId
}
