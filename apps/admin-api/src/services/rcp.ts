import { BIZ_PREFIX } from '@yanglao/shared'
import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { parseDate } from '../lib/ids.js'
import { maskPhone } from '../lib/serialize.js'
import { getDb, rethrow, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo } from './tenant.js'

const org = () => actor().orgId

export async function listConsults(query: { page: number; pageSize: number }) {
  const where = { orgId: org(), deleted: false }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.rcpConsultation.count({ where }),
    db.rcpConsultation.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { consultAt: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list: list.map((row) => ({ ...row, phone: maskPhone(row.phone) })) }
}

export async function createConsult(input: {
  consultantName: string
  phone?: string
  elderName?: string
  elderId?: string
  channel?: string
  result?: string
  expectedDate?: string
  nextContactAt?: string
  stopContact?: boolean
  remark?: string
}) {
  await assertOrgWritable()
  if (input.stopContact && input.nextContactAt) throw new ApiError(400, '已停止联系，不能填写回访时间')
  const row = await transaction(async (db) => {
    const consultNo = await allocateNo(db, BIZ_PREFIX.consult, async (head) => {
      const latest = await db.rcpConsultation.findFirst({ where: { orgId: org(), consultNo: { startsWith: head } }, orderBy: { consultNo: 'desc' } })
      return latest?.consultNo ?? null
    })
    return db.rcpConsultation.create({
      data: {
        orgId: org(),
        consultNo,
        consultAt: new Date(),
        channel: input.channel,
        consultantName: input.consultantName,
        phone: input.phone,
        elderName: input.elderName,
        elderId: input.elderId ? BigInt(input.elderId) : null,
        expectedDate: input.expectedDate ? parseDate(input.expectedDate) : null,
        result: input.result,
        nextContactAt: input.stopContact ? null : input.nextContactAt ? new Date(input.nextContactAt) : null,
        stopContact: input.stopContact ?? false,
        remark: input.remark,
        receptionistId: actor().employeeId,
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'rcp', action: 'create', bizType: 'consult', bizId: row.id, summary: row.consultNo })
  return row
}

export async function updateConsult(id: bigint, version: number, input: { result?: string; nextContactAt?: string | null; stopContact?: boolean; remark?: string }) {
  const current = await getDb().rcpConsultation.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!current) throw new ApiError(404, '咨询单不存在')
  const stop = input.stopContact ?? current.stopContact
  if (stop && input.nextContactAt) throw new ApiError(400, '已停止联系，不能填写回访时间')
  const result = await getDb().rcpConsultation.updateMany({
    where: { id, version, deleted: false },
    data: {
      result: input.result,
      stopContact: input.stopContact,
      nextContactAt: stop ? null : input.nextContactAt ? new Date(input.nextContactAt) : undefined,
      remark: input.remark,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  await auditLog({ module: 'rcp', action: 'edit', bizType: 'consult', bizId: id, summary: '更新咨询' })
}

export async function listVisits(query: { page: number; pageSize: number }) {
  const where = { orgId: org(), deleted: false }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.rcpVisit.count({ where }),
    db.rcpVisit.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { arriveAt: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

export async function createVisit(input: { visitorName: string; phone?: string; elderId?: string; arriveAt: string; leaveAt?: string; companionCount?: number; purpose?: string; appointmentId?: string }) {
  await assertOrgWritable()
  if (input.leaveAt && new Date(input.leaveAt) < new Date(input.arriveAt)) throw new ApiError(400, '离场时间不得早于到达时间')
  try {
    const row = await transaction(async (db) => {
      const visitNo = await allocateNo(db, BIZ_PREFIX.visit, async (head) => {
        const latest = await db.rcpVisit.findFirst({ where: { orgId: org(), visitNo: { startsWith: head } }, orderBy: { visitNo: 'desc' } })
        return latest?.visitNo ?? null
      })
      return db.rcpVisit.create({
        data: {
          orgId: org(),
          visitNo,
          visitorName: input.visitorName,
          phone: input.phone,
          elderId: input.elderId ? BigInt(input.elderId) : null,
          arriveAt: new Date(input.arriveAt),
          leaveAt: input.leaveAt ? new Date(input.leaveAt) : null,
          companionCount: input.companionCount ?? 0,
          purpose: input.purpose,
          appointmentId: input.appointmentId ? BigInt(input.appointmentId) : null,
          status: input.leaveAt ? 'left' : 'arrived',
          receptionistId: actor().employeeId,
          createdBy: actor().userId,
        },
      })
    })
    await auditLog({ module: 'rcp', action: 'create', bizType: 'visit', bizId: row.id, summary: row.visitNo })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updateVisit(id: bigint, version: number, input: { leaveAt?: string }) {
  const current = await getDb().rcpVisit.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!current) throw new ApiError(404, '来访不存在')
  if (input.leaveAt && new Date(input.leaveAt) < current.arriveAt) throw new ApiError(400, '离场时间不得早于到达时间')
  const result = await getDb().rcpVisit.updateMany({
    where: { id, version, deleted: false },
    data: { leaveAt: input.leaveAt ? new Date(input.leaveAt) : undefined, status: input.leaveAt ? 'left' : undefined, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
}

export async function listAppointments(query: { page: number; pageSize: number }) {
  const where = { orgId: org(), deleted: false }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.rcpAppointment.count({ where }),
    db.rcpAppointment.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { apptDate: 'desc' } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list: list.map((row) => ({ ...row, phone: maskPhone(row.phone) })) }
}

export async function createAppointment(input: { apptType: string; visitorName: string; phone?: string; elderId?: string; apptDate: string; timeSlot?: string; peopleCount?: number; consultId?: string; remark?: string }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const apptNo = await allocateNo(db, BIZ_PREFIX.appointment, async (head) => {
      const latest = await db.rcpAppointment.findFirst({ where: { orgId: org(), apptNo: { startsWith: head } }, orderBy: { apptNo: 'desc' } })
      return latest?.apptNo ?? null
    })
    return db.rcpAppointment.create({
      data: {
        orgId: org(),
        apptNo,
        apptType: input.apptType,
        visitorName: input.visitorName,
        phone: input.phone,
        elderId: input.elderId ? BigInt(input.elderId) : null,
        apptDate: parseDate(input.apptDate),
        timeSlot: input.timeSlot,
        peopleCount: input.peopleCount ?? 1,
        status: 'pending',
        consultId: input.consultId ? BigInt(input.consultId) : null,
        remark: input.remark,
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'rcp', action: 'create', bizType: 'appt', bizId: row.id, summary: row.apptNo })
  return row
}

export async function updateAppointment(id: bigint, version: number, input: { status?: string; remark?: string }) {
  const allowed = ['pending', 'confirmed', 'cancelled', 'no_show']
  if (input.status && !allowed.includes(input.status)) throw new ApiError(400, '预约状态不正确')
  const result = await getDb().rcpAppointment.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { status: input.status, remark: input.remark, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  await auditLog({ module: 'rcp', action: 'edit', bizType: 'appt', bizId: id, summary: input.status ?? '更新预约' })
}

export async function arriveAppointment(id: bigint) {
  const appt = await getDb().rcpAppointment.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!appt) throw new ApiError(404, '预约不存在')
  if (appt.status === 'cancelled' || appt.status === 'no_show') throw new ApiError(400, '预约已结束')
  const visit = await createVisit({
    visitorName: appt.visitorName,
    phone: appt.phone ?? undefined,
    elderId: appt.elderId?.toString(),
    arriveAt: new Date().toISOString(),
    appointmentId: id.toString(),
  })
  await getDb().rcpAppointment.update({ where: { id }, data: { status: 'arrived', updatedBy: actor().userId } })
  return visit
}
