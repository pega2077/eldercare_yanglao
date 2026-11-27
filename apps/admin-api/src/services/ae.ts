import { BIZ_PREFIX } from '@yanglao/shared'
import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { getDb, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo } from './tenant.js'

const org = () => actor().orgId

export async function listTypes() {
  return getDb().aeEventType.findMany({ where: { deleted: false, OR: [{ orgId: null }, { orgId: org() }] }, orderBy: { code: 'asc' } })
}

export async function saveType(input: { code: string; name: string; defaultSeverity?: string; status?: string; id?: string }) {
  if (input.id) {
    const used = await getDb().aeEvent.count({ where: { eventTypeId: BigInt(input.id), deleted: false } })
    if (used > 0 && input.status !== 'disabled') throw new ApiError(400, '已使用的事件类型只能停用')
    return getDb().aeEventType.update({ where: { id: BigInt(input.id) }, data: { name: input.name, status: input.status ?? 'disabled', updatedBy: actor().userId } })
  }
  return getDb().aeEventType.create({
    data: { orgId: org(), code: input.code, name: input.name, defaultSeverity: input.defaultSeverity, status: 'enabled', createdBy: actor().userId },
  })
}

export async function listEvents(query: { page: number; pageSize: number; status?: string }) {
  const where = { orgId: org(), deleted: false, ...(query.status ? { status: query.status } : {}) }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.aeEvent.count({ where }),
    db.aeEvent.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { occurAt: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

export async function createEvent(input: { eventTypeId: string; elderId?: string; admissionId?: string; occurAt: string; location?: string; description: string; measuresTaken?: string; severity?: string; followerId?: string }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const eventNo = await allocateNo(db, BIZ_PREFIX.adverseEvent, async (head) => {
      const latest = await db.aeEvent.findFirst({ where: { orgId: org(), eventNo: { startsWith: head } }, orderBy: { eventNo: 'desc' } })
      return latest?.eventNo ?? null
    })
    return db.aeEvent.create({
      data: {
        orgId: org(),
        eventNo,
        eventTypeId: BigInt(input.eventTypeId),
        elderId: input.elderId ? BigInt(input.elderId) : null,
        admissionId: input.admissionId ? BigInt(input.admissionId) : null,
        occurAt: new Date(input.occurAt),
        recordedAt: new Date(),
        location: input.location,
        description: input.description,
        measuresTaken: input.measuresTaken,
        severity: input.severity ?? 'minor',
        status: 'reported',
        reporterId: actor().userId,
        followerId: input.followerId ? BigInt(input.followerId) : null,
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'ae', action: 'create', bizType: 'event', bizId: row.id, summary: row.eventNo })
  return row
}

export async function getEvent(id: bigint) {
  const row = await getDb().aeEvent.findFirst({ where: { id, orgId: org(), deleted: false }, include: { follows: { orderBy: { followAt: 'asc' } } } })
  if (!row) throw new ApiError(404, '事件不存在')
  return row
}

export async function followEvent(id: bigint, input: { action: string; result?: string }) {
  const event = await getEvent(id)
  if (event.status === 'closed') throw new ApiError(400, '已关闭事件不能跟进')
  await getDb().aeEventFollow.create({ data: { eventId: id, followerId: actor().userId, action: input.action, result: input.result } })
  if (event.status === 'reported') await getDb().aeEvent.update({ where: { id }, data: { status: 'following', updatedBy: actor().userId } })
  await auditLog({ module: 'ae', action: 'follow', bizType: 'event', bizId: id, summary: '跟进' })
}

export async function closeEvent(id: bigint, resultText: string) {
  requireReason(resultText, '关闭必须填写结果')
  const event = await getEvent(id)
  if (event.status === 'closed') throw new ApiError(400, '事件已关闭')
  await getDb().aeEvent.update({ where: { id }, data: { status: 'closed', closeResult: resultText, closedAt: new Date(), updatedBy: actor().userId } })
  await auditLog({ module: 'ae', action: 'close', bizType: 'event', bizId: id, summary: '关闭事件', reason: resultText })
}

export async function reopenEvent(id: bigint, reason: string) {
  requireReason(reason, '重开必须填写原因')
  const event = await getEvent(id)
  if (event.status !== 'closed') throw new ApiError(400, '只有已关闭事件可以重开')
  await getDb().aeEvent.update({ where: { id }, data: { status: 'following', reopenReason: reason, updatedBy: actor().userId } })
  await auditLog({ module: 'ae', action: 'reopen', bizType: 'event', bizId: id, summary: '重开事件', reason })
}

export async function stats() {
  const rows = await getDb().aeEvent.groupBy({ by: ['eventTypeId', 'severity', 'status'], where: { orgId: org(), deleted: false }, _count: { _all: true } })
  const open = rows.filter((row) => row.status === 'reported' || row.status === 'following').reduce((sum, row) => sum + row._count._all, 0)
  return { rows, open }
}

export async function saveAnalysis(input: { periodStart: string; periodEnd: string; dimension: string }) {
  const events = await getDb().aeEvent.findMany({
    where: { orgId: org(), deleted: false, occurAt: { gte: new Date(input.periodStart), lte: new Date(input.periodEnd) } },
  })
  const snapshot: Record<string, number> = {}
  for (const event of events) {
    const key = input.dimension === 'floor' ? String(event.floorId ?? 'none')
      : input.dimension === 'shift' ? String(event.shiftId ?? 'none')
        : input.dimension === 'hour' ? String(event.occurAt.getHours())
          : input.dimension === 'care_level' ? 'care'
            : String(event.eventTypeId)
    snapshot[key] = (snapshot[key] ?? 0) + 1
  }
  return getDb().aeEventAnalysis.create({
    data: { orgId: org(), periodStart: new Date(input.periodStart), periodEnd: new Date(input.periodEnd), dimension: input.dimension, snapshot, createdBy: actor().userId },
  })
}
