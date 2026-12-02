import { BIZ_PREFIX } from '@yanglao/shared'
import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { addDays, parseDate } from '../lib/ids.js'
import { getDb, rethrow, transaction, type Db } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo } from './tenant.js'
import { testHooks } from './test-hooks.js'

const org = () => actor().orgId

async function logBed(db: Db, bedId: bigint, fromStatus: string | null, toStatus: string, reason: string, bizType: string, bizId?: bigint) {
  await db.bedStatusLog.create({
    data: { orgId: org(), bedId, fromStatus, toStatus, reason, bizType, bizId, operatorId: actor().userId },
  })
}

export async function listReservations(query: { page: number; pageSize: number }) {
  const where = { orgId: org(), deleted: false }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.chkReservation.count({ where }),
    db.chkReservation.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { id: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

export async function createReservation(input: { elderId?: string; elderName?: string; phone?: string; contactName?: string; expectedDate?: string; consultId?: string; remark?: string }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const reservationNo = await allocateNo(db, BIZ_PREFIX.reservation, async (head) => {
      const latest = await db.chkReservation.findFirst({ where: { orgId: org(), reservationNo: { startsWith: head } }, orderBy: { reservationNo: 'desc' } })
      return latest?.reservationNo ?? null
    })
    return db.chkReservation.create({
      data: {
        orgId: org(),
        reservationNo,
        elderId: input.elderId ? BigInt(input.elderId) : null,
        elderName: input.elderName,
        phone: input.phone,
        contactName: input.contactName,
        expectedDate: input.expectedDate ? parseDate(input.expectedDate) : null,
        source: input.consultId ? 'consult' : 'direct',
        consultId: input.consultId ? BigInt(input.consultId) : null,
        status: 'applied',
        remark: input.remark,
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'chk', action: 'create', bizType: 'reservation', bizId: row.id, summary: row.reservationNo })
  return row
}

export async function updateReservation(id: bigint, version: number, input: { status?: string; remark?: string; priority?: number }) {
  const result = await getDb().chkReservation.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { status: input.status, remark: input.remark, priority: input.priority, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
}

export async function cancelReservation(id: bigint) {
  await transaction(async (db) => {
    const row = await db.chkReservation.findFirst({ where: { id, orgId: org(), deleted: false } })
    if (!row) throw new ApiError(404, '候住单不存在')
    await db.chkReservation.update({ where: { id }, data: { status: 'cancelled', updatedBy: actor().userId } })
    const holds = await db.chkBedHold.findMany({ where: { reservationId: id, status: 'holding', deleted: false } })
    for (const hold of holds) {
      await db.chkBedHold.update({ where: { id: hold.id }, data: { status: 'released', updatedBy: actor().userId } })
      const bed = await db.bedBed.findFirst({ where: { id: hold.bedId } })
      if (bed?.status === 'reserved') {
        await db.bedBed.update({ where: { id: bed.id }, data: { status: 'vacant', version: { increment: 1 }, updatedBy: actor().userId } })
        await logBed(db, bed.id, 'reserved', 'vacant', '取消候住释放', 'hold', hold.id)
      }
    }
  })
  await auditLog({ module: 'chk', action: 'cancel', bizType: 'reservation', bizId: id, summary: '取消候住' })
}

export async function listAssessments() {
  return getDb().chkAssessment.findMany({
    where: { orgId: org(), deleted: false },
    orderBy: { id: 'desc' },
    take: 100,
    include: { elder: true },
  })
}

export async function listScales() {
  return getDb().chkAssessScale.findMany({
    where: { deleted: false, OR: [{ orgId: null }, { orgId: org() }] },
    include: { items: { where: { deleted: false }, orderBy: { sortNo: 'asc' } } },
  })
}

export async function saveScale(input: { id?: string; version?: number; code: string; name: string; items: { itemNo: string; title: string; options?: unknown; scoreRule?: unknown }[] }) {
  return transaction(async (db) => {
    let scaleId: bigint
    if (input.id) {
      scaleId = BigInt(input.id)
      const result = await db.chkAssessScale.updateMany({
        where: { id: scaleId, version: Number(input.version ?? 0), deleted: false, OR: [{ orgId: null }, { orgId: org() }] },
        data: { name: input.name, versionNo: { increment: 1 }, updatedBy: actor().userId, version: { increment: 1 } },
      })
      changed(result.count)
      await db.chkAssessScaleItem.updateMany({ where: { scaleId, deleted: false }, data: { deleted: true } })
    } else {
      const created = await db.chkAssessScale.create({ data: { orgId: org(), code: input.code, name: input.name, status: 'enabled', createdBy: actor().userId } })
      scaleId = created.id
    }
    for (const [index, item] of input.items.entries()) {
      await db.chkAssessScaleItem.create({
        data: {
          scaleId,
          itemNo: item.itemNo,
          title: item.title,
          options: item.options ?? undefined,
          scoreRule: item.scoreRule ?? undefined,
          sortNo: index,
        },
      })
    }
    return db.chkAssessScale.findFirst({
      where: { id: scaleId },
      include: { items: { where: { deleted: false }, orderBy: { sortNo: 'asc' } } },
    })
  })
}

export async function deleteScale(id: bigint) {
  const current = await getDb().chkAssessScale.findFirst({ where: { id, deleted: false } })
  if (!current) throw new ApiError(404, '量表不存在')
  if (current.orgId == null) throw new ApiError(400, '系统量表不能删除')
  if (current.orgId !== org()) throw new ApiError(403, '不能删除其他机构的量表')
  const used = await getDb().chkAssessment.count({ where: { scaleId: id, deleted: false } })
  blocked(used, '量表已被评估使用，不能删除')
  const result = await getDb().chkAssessScale.updateMany({
    where: { id, deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'chk', action: 'delete', bizType: 'scale', bizId: id, summary: '删除量表' })
}

export async function createAssessment(input: { reservationId?: string; elderId: string; scaleId: string; answers?: unknown; totalScore?: string; resultLevel?: string; suggestedCareLevelId?: string; nextAssessDate?: string }) {
  await assertOrgWritable()
  const row = await getDb().chkAssessment.create({
    data: {
      orgId: org(),
      reservationId: input.reservationId ? BigInt(input.reservationId) : null,
      elderId: BigInt(input.elderId),
      scaleId: BigInt(input.scaleId),
      assessorId: actor().employeeId,
      assessDate: parseDate(new Date().toISOString()),
      answers: input.answers ?? undefined,
      totalScore: input.totalScore,
      resultLevel: input.resultLevel,
      suggestedCareLevelId: input.suggestedCareLevelId ? BigInt(input.suggestedCareLevelId) : null,
      nextAssessDate: input.nextAssessDate ? parseDate(input.nextAssessDate) : null,
      status: 'draft',
      createdBy: actor().userId,
    },
  })
  if (input.reservationId) {
    await getDb().chkReservation.updateMany({ where: { id: BigInt(input.reservationId), status: 'applied' }, data: { status: 'assessing' } })
  }
  await auditLog({ module: 'chk', action: 'create', bizType: 'assessment', bizId: row.id, summary: '保存评估' })
  return row
}

function optionScore(options: unknown, picked: string): number {
  if (!Array.isArray(options)) return 0
  for (const option of options) {
    if (!option || typeof option !== 'object') continue
    const row = option as { value?: unknown; label?: unknown; score?: unknown }
    const key = String(row.value ?? row.label ?? '')
    if (key !== picked) continue
    const score = typeof row.score === 'number' ? row.score : Number(row.score ?? 0)
    return Number.isFinite(score) ? score : 0
  }
  return 0
}

export async function confirmAssessment(id: bigint) {
  const row = await getDb().chkAssessment.findFirst({
    where: { id, orgId: org(), deleted: false },
    include: { scale: { include: { items: { where: { deleted: false }, orderBy: { sortNo: 'asc' } } } } },
  })
  if (!row) throw new ApiError(404, '评估不存在')
  if (row.status === 'confirmed') throw new ApiError(400, '评估已确认，如需修改请新开一次评估')
  const answers = row.answers && typeof row.answers === 'object' && !Array.isArray(row.answers) ? row.answers as Record<string, unknown> : null
  let totalScore = row.totalScore?.toString() ?? null
  if (answers) {
    const missing = row.scale.items.filter((item) => answers[item.itemNo] == null || answers[item.itemNo] === '')
    if (missing.length > 0) throw new ApiError(400, '评估还有未答题目')
    const score = row.scale.items.reduce((sum, item) => sum + optionScore(item.options, String(answers[item.itemNo])), 0)
    totalScore = score.toFixed(2)
  }
  await getDb().chkAssessment.update({ where: { id }, data: { status: 'confirmed', totalScore, updatedBy: actor().userId } })
  await auditLog({ module: 'chk', action: 'confirm', bizType: 'assessment', bizId: id, summary: '确认评估' })
}

export async function listQueue() {
  return getDb().chkWaitingQueue.findMany({
    where: { orgId: org(), deleted: false },
    include: { reservation: true },
    orderBy: [{ priority: 'desc' }, { queueNo: 'asc' }],
  })
}

export async function enqueue(reservationId: bigint) {
  const count = await getDb().chkWaitingQueue.count({ where: { orgId: org(), deleted: false } })
  const row = await getDb().chkWaitingQueue.create({
    data: { orgId: org(), reservationId, queueNo: count + 1, status: 'queued', createdBy: actor().userId },
  })
  await getDb().chkReservation.update({ where: { id: reservationId }, data: { status: 'queued' } })
  await auditLog({ module: 'chk', action: 'queue', bizType: 'queue', bizId: row.id, summary: `排队 ${row.queueNo}` })
  return row
}

export async function patchQueue(id: bigint, version: number, input: { queueNo?: number; priority?: number; inviteUntil?: string; status?: string }) {
  const result = await getDb().chkWaitingQueue.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      queueNo: input.queueNo,
      priority: input.priority,
      inviteUntil: input.inviteUntil ? new Date(input.inviteUntil) : undefined,
      status: input.status,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  if (input.status === 'invited') {
    const row = await getDb().chkWaitingQueue.findFirst({ where: { id } })
    if (row) await getDb().chkReservation.update({ where: { id: row.reservationId }, data: { status: 'invited' } })
  }
  await auditLog({ module: 'chk', action: 'edit', bizType: 'queue', bizId: id, summary: '调整排队' })
}

export async function holdBed(input: { reservationId: string; bedId: string; version: number | string; holdUntil: string }) {
  await assertOrgWritable()
  try {
    const row = await transaction(async (db) => {
      const bedId = BigInt(input.bedId)
      const bed = await db.bedBed.findFirst({ where: { id: bedId, orgId: org(), deleted: false } })
      if (!bed || bed.status !== 'vacant') throw new ApiError(409, '床位不可锁定')
      const updated = await db.bedBed.updateMany({
        where: { id: bedId, version: Number(input.version), status: 'vacant', deleted: false },
        data: { status: 'reserved', updatedBy: actor().userId, version: { increment: 1 } },
      })
      if (updated.count === 0) throw new ApiError(409, '床位已被他人占用，请重选')
      const hold = await db.chkBedHold.create({
        data: {
          orgId: org(),
          reservationId: BigInt(input.reservationId),
          bedId,
          holdFrom: new Date(),
          holdUntil: new Date(input.holdUntil),
          status: 'holding',
          createdBy: actor().userId,
        },
      })
      await logBed(db, bedId, 'vacant', 'reserved', '选房锁定', 'hold', hold.id)
      return hold
    })
    await auditLog({ module: 'chk', action: 'hold', bizType: 'hold', bizId: row.id, summary: '锁定床位' })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function releaseExpiredHolds() {
  const now = new Date()
  const holds = await getDb().chkBedHold.findMany({ where: { status: 'holding', deleted: false, holdUntil: { lt: now } } })
  for (const hold of holds) {
    await transaction(async (db) => {
      await db.chkBedHold.updateMany({ where: { id: hold.id, status: 'holding' }, data: { status: 'expired' } })
      const bed = await db.bedBed.findFirst({ where: { id: hold.bedId, status: 'reserved' } })
      if (bed) {
        await db.bedBed.update({ where: { id: bed.id }, data: { status: 'vacant', version: { increment: 1 } } })
        await db.bedStatusLog.create({
          data: { orgId: hold.orgId, bedId: bed.id, fromStatus: 'reserved', toStatus: 'vacant', reason: '锁定超时', bizType: 'hold', bizId: hold.id },
        })
      }
    })
  }
  return holds.length
}

export async function admit(input: { elderId: string; bedId: string; version: number | string; careLevelId?: string; reservationId?: string; assessmentId: string; admitDate: string; signerName?: string; missingContactReason?: string }) {
  await assertOrgWritable()
  try {
    const row = await transaction(async (db) => {
      const assessment = await db.chkAssessment.findFirst({ where: { id: BigInt(input.assessmentId), orgId: org(), deleted: false } })
      if (!assessment || assessment.status !== 'confirmed') throw new ApiError(400, '未确认的评估不能作为入院依据')
      const elder = await db.eldElder.findFirst({ where: { id: BigInt(input.elderId), orgId: org(), deleted: false }, include: { contacts: { where: { deleted: false, isEmergency: true } } } })
      if (!elder) throw new ApiError(404, '老人不存在')
      if (elder.contacts.length === 0 && !input.missingContactReason && !elder.missingContactReason) {
        throw new ApiError(400, '无紧急联系人时必须填写待补原因')
      }
      const bedId = BigInt(input.bedId)
      const bed = await db.bedBed.findFirst({ where: { id: bedId, orgId: org(), deleted: false }, include: { room: true } })
      if (!bed || (bed.status !== 'vacant' && bed.status !== 'reserved')) throw new ApiError(409, '床位不可入住')
      const taken = await db.bedBed.updateMany({
        where: { id: bedId, version: Number(input.version), deleted: false, status: { in: ['vacant', 'reserved'] } },
        data: { status: 'occupied', elderId: elder.id, updatedBy: actor().userId, version: { increment: 1 } },
      })
      if (taken.count === 0) throw new ApiError(409, '床位已被他人占用，请重选')
      if (testHooks.failAdmissionAfterBed) throw new Error('入院事务模拟失败')
      const admissionNo = await allocateNo(db, BIZ_PREFIX.admission, async (head) => {
        const latest = await db.chkAdmission.findFirst({ where: { orgId: org(), admissionNo: { startsWith: head } }, orderBy: { admissionNo: 'desc' } })
        return latest?.admissionNo ?? null
      })
      const admitDate = parseDate(input.admitDate)
      const admission = await db.chkAdmission.create({
        data: {
          orgId: org(),
          admissionNo,
          elderId: elder.id,
          reservationId: input.reservationId ? BigInt(input.reservationId) : null,
          bedId,
          careLevelId: input.careLevelId ? BigInt(input.careLevelId) : assessment.suggestedCareLevelId,
          admitDate,
          status: 'in_residence',
          missingContactReason: input.missingContactReason ?? elder.missingContactReason,
          createdBy: actor().userId,
        },
      })
      await logBed(db, bedId, bed.status, 'occupied', '入院登记', 'admission', admission.id)
      const contractNo = await allocateNo(db, BIZ_PREFIX.contract, async (head) => {
        const latest = await db.chkContract.findFirst({ where: { orgId: org(), contractNo: { startsWith: head } }, orderBy: { contractNo: 'desc' } })
        return latest?.contractNo ?? null
      })
      await db.chkContract.create({
        data: {
          orgId: org(),
          admissionId: admission.id,
          contractNo,
          signDate: admitDate,
          startDate: admitDate,
          signerName: input.signerName ?? elder.name,
          careLevelId: admission.careLevelId,
          status: 'active',
          feeSnapshot: {},
          createdBy: actor().userId,
        },
      })
      const standards = await db.feeStandard.findMany({
        where: {
          orgId: org(),
          deleted: false,
          effectiveFrom: { lte: admitDate },
          OR: [{ effectiveTo: null }, { effectiveTo: { gte: admitDate } }],
        },
        include: { feeItem: true },
      })
      for (const standard of standards) {
        const levelOk = !standard.careLevelId || standard.careLevelId === admission.careLevelId
        const roomOk = !standard.roomTypeId || standard.roomTypeId === bed.room.roomTypeId
        if (!levelOk || !roomOk || standard.feeItem.status !== 'enabled') continue
        await db.feeElderPlan.create({
          data: {
            orgId: org(),
            admissionId: admission.id,
            feeItemId: standard.feeItemId,
            price: standard.price,
            chargeCycle: standard.feeItem.chargeCycle,
            startDate: admitDate,
            source: 'admission',
            createdBy: actor().userId,
          },
        })
      }
      await db.carePlan.create({
        data: {
          orgId: org(),
          admissionId: admission.id,
          elderId: elder.id,
          versionNo: 1,
          careLevelId: admission.careLevelId,
          effectiveFrom: admitDate,
          status: 'draft',
          createdBy: actor().userId,
        },
      })
      await db.feeAccount.create({ data: { orgId: org(), elderId: elder.id, admissionId: admission.id, createdBy: actor().userId } })
      await db.feeDeposit.create({ data: { orgId: org(), admissionId: admission.id, createdBy: actor().userId } })
      await db.eldElder.update({ where: { id: elder.id }, data: { status: 'in_residence', careLevelId: admission.careLevelId, updatedBy: actor().userId } })
      if (input.reservationId) {
        await db.chkReservation.update({ where: { id: BigInt(input.reservationId) }, data: { status: 'admitted', elderId: elder.id } })
        await db.chkBedHold.updateMany({ where: { reservationId: BigInt(input.reservationId), bedId, status: 'holding' }, data: { status: 'confirmed' } })
      }
      return admission
    })
    await auditLog({ module: 'chk', action: 'admit', bizType: 'admission', bizId: row.id, summary: row.admissionNo })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function changeBed(admissionId: bigint, input: { bedId: string; version: number | string; reason: string }) {
  requireReason(input.reason, '请填写换床原因')
  const row = await transaction(async (db) => {
    const admission = await db.chkAdmission.findFirst({ where: { id: admissionId, orgId: org(), deleted: false } })
    if (!admission || !['in_residence', 'on_leave'].includes(admission.status)) throw new ApiError(400, '当前入住不能换床')
    const nextId = BigInt(input.bedId)
    const next = await db.bedBed.findFirst({ where: { id: nextId, orgId: org(), deleted: false } })
    if (!next || next.status !== 'vacant') throw new ApiError(409, '新床不可用，本次变更取消')
    const taken = await db.bedBed.updateMany({
      where: { id: nextId, version: Number(input.version), status: 'vacant', deleted: false },
      data: { status: 'occupied', elderId: admission.elderId, version: { increment: 1 }, updatedBy: actor().userId },
    })
    if (taken.count === 0) throw new ApiError(409, '新床已被占用，本次变更取消')
    const old = await db.bedBed.findFirst({ where: { id: admission.bedId } })
    await db.bedBed.update({ where: { id: admission.bedId }, data: { status: 'to_clean', elderId: null, version: { increment: 1 }, updatedBy: actor().userId } })
    await logBed(db, admission.bedId, old?.status ?? 'occupied', 'to_clean', input.reason, 'bed-change', admissionId)
    await logBed(db, nextId, 'vacant', 'occupied', input.reason, 'bed-change', admissionId)
    await db.chkAdmission.update({ where: { id: admissionId }, data: { bedId: nextId, updatedBy: actor().userId } })
    return db.chkBedChange.create({
      data: {
        orgId: org(),
        admissionId,
        fromBedId: admission.bedId,
        toBedId: nextId,
        changeDate: parseDate(new Date().toISOString()),
        reason: input.reason,
        operatorId: actor().userId,
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'chk', action: 'bed-change', bizType: 'admission', bizId: admissionId, summary: '换床', reason: input.reason })
  return row
}

export async function discharge(admissionId: bigint, input: { dischargeDate: string; reason: string; followerId?: string }) {
  requireReason(input.reason, '请填写出院原因')
  const row = await transaction(async (db) => {
    const admission = await db.chkAdmission.findFirst({ where: { id: admissionId, orgId: org(), deleted: false } })
    if (!admission || !['in_residence', 'on_leave'].includes(admission.status)) throw new ApiError(400, '当前入住不能出院')
    const openEvents = await db.aeEvent.findMany({ where: { admissionId, deleted: false, status: { in: ['reported', 'following'] } } })
    const checklist = {
      openEvents: openEvents.map((event) => ({ id: event.id.toString(), eventNo: event.eventNo, followerId: input.followerId ?? event.followerId?.toString() ?? null })),
    }
    const dischargeRow = await db.chkDischarge.create({
      data: {
        orgId: org(),
        admissionId,
        dischargeDate: parseDate(input.dischargeDate),
        reason: input.reason,
        checklist,
        status: 'done',
        operatorId: actor().userId,
        createdBy: actor().userId,
      },
    })
    await db.chkAdmission.update({ where: { id: admissionId }, data: { status: 'discharged', updatedBy: actor().userId } })
    const bed = await db.bedBed.findFirst({ where: { id: admission.bedId } })
    await db.bedBed.update({ where: { id: admission.bedId }, data: { status: 'to_clean', elderId: null, version: { increment: 1 }, updatedBy: actor().userId } })
    await logBed(db, admission.bedId, bed?.status ?? 'occupied', 'to_clean', input.reason, 'discharge', dischargeRow.id)
    await db.careTask.updateMany({
      where: { admissionId, status: 'pending', scheduleDate: { gte: parseDate(input.dischargeDate) } },
      data: { status: 'skipped', skipReason: '出院', updatedBy: actor().userId },
    })
    await db.eldElder.update({ where: { id: admission.elderId }, data: { status: 'discharged', updatedBy: actor().userId } })
    return dischargeRow
  })
  await auditLog({ module: 'chk', action: 'discharge', bizType: 'admission', bizId: admissionId, summary: '出院登记', reason: input.reason })
  return row
}

export async function listAdmissions(query: { page: number; pageSize: number; status?: string }) {
  const where = { orgId: org(), deleted: false, ...(query.status ? { status: query.status } : {}) }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.chkAdmission.count({ where }),
    db.chkAdmission.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { id: 'desc' }, include: { elder: true, bed: true } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

void addDays
