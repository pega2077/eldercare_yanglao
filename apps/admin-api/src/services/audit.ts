import { actor } from '../lib/context.js'
import { insertAudit } from '../repositories/audit.js'
import { getDb } from '../repositories/db.js'

export async function auditLog(input: {
  module: string
  action: string
  bizType?: string
  bizId?: bigint
  summary?: string
  reason?: string
  orgId?: bigint | null
}): Promise<void> {
  const current = actor()
  await insertAudit(getDb(), {
    orgId: input.orgId === undefined ? current.orgId : input.orgId,
    userId: current.userId,
    module: input.module,
    action: input.action,
    bizType: input.bizType,
    bizId: input.bizId,
    summary: input.summary,
    reason: input.reason,
    ip: current.ip,
  })
}
