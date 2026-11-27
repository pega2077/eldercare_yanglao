import type { Db } from './db.js'

export async function insertAudit(
  db: Db,
  input: {
    orgId: bigint | null
    userId: bigint
    module: string
    action: string
    bizType?: string
    bizId?: bigint
    summary?: string
    reason?: string
    ip?: string | null
  },
): Promise<void> {
  await db.sysOperationLog.create({
    data: {
      orgId: input.orgId,
      userId: input.userId,
      module: input.module,
      action: input.action,
      bizType: input.bizType,
      bizId: input.bizId,
      summary: input.summary,
      reason: input.reason,
      ip: input.ip ?? undefined,
    },
  })
}
