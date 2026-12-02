import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { addDays, parseDate } from '../lib/ids.js'
import { getDb, isUniqueViolation, rethrow, transaction, type Db } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'

const org = () => actor().orgId

function selfAssignee() {
  return actor().dataScope === 'self' ? actor().employeeId ?? 0n : undefined
}

function clockMinutes(value: Date): number {
  return value.getUTCHours() * 60 + value.getUTCMinutes()
}

function clockText(value: Date): string {
  return `${String(value.getUTCHours()).padStart(2, '0')}:${String(value.getUTCMinutes()).padStart(2, '0')}`
}

function parseSlot(timeSlot: string | null | undefined): number | null {
  if (!timeSlot) return null
  const matched = timeSlot.match(/(\d{1,2}):(\d{2})/)
  if (!matched) return null
  const hours = Number(matched[1])
  const minutes = Number(matched[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

function shiftCovers(shift: { startTime: Date; endTime: Date; crossMidnight: boolean }, minutes: number): boolean {
  const start = clockMinutes(shift.startTime)
  const end = clockMinutes(shift.endTime)
  if (shift.crossMidnight) return minutes >= start || minutes < end
  return minutes >= start && minutes < end
}

function dueOn(scheduleDate: Date, minutes: number, crossMidnight: boolean, shiftStart: number): Date {
  const due = new Date(scheduleDate)
  if (crossMidnight && minutes < shiftStart) due.setUTCDate(due.getUTCDate() + 1)
  due.setUTCHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return due
}

function bedLabel(bed: { bedNo: string; room: { roomNo: string; floor?: { name: string; building?: { name: string } } } } | null): string | null {
  if (!bed) return null
  const building = bed.room.floor?.building?.name
  const floor = bed.room.floor?.name
  return [building, floor, `${bed.room.roomNo}-${bed.bedNo}`].filter(Boolean).join(' ')
}

async function resolveAssignee(db: Db, bedId: bigint | null, scheduleDate: Date, timeSlot: string | null) {
  const slot = parseSlot(timeSlot)
  let floorId: bigint | null = null
  if (bedId) {
    const bed = await db.bedBed.findFirst({ where: { id: bedId }, include: { room: true } })
    floorId = bed?.room.floorId ?? null
  }
  const schedules = await db.careSchedule.findMany({
    where: {
      orgId: org(),
      deleted: false,
      scheduleDate,
      status: 'published',
      ...(floorId ? { OR: [{ floorId }, { floorId: null }] } : { floorId: null }),
    },
    include: { shift: true },
  })
  const covering = slot == null ? schedules : schedules.filter((row) => shiftCovers(row.shift, slot))
  const floorMatches = covering.filter((row) => floorId != null && row.floorId === floorId)
  const chosen = floorMatches.length === 1 ? floorMatches[0] : floorMatches.length === 0 && covering.length === 1 ? covering[0] : null
  const minutes = slot ?? (chosen ? clockMinutes(chosen.shift.startTime) : null)
  return {
    shiftId: chosen?.shiftId ?? null,
    assigneeId: chosen?.employeeId ?? null,
    dueTime: minutes == null || !chosen ? null : dueOn(scheduleDate, minutes, chosen.shift.crossMidnight, clockMinutes(chosen.shift.startTime)),
  }
}

export async function listLevels() {
  return getDb().careLevel.findMany({ where: { orgId: org(), deleted: false }, orderBy: { sortNo: 'asc' } })
}

export async function updateLevel(id: bigint, version: number, input: { name?: string; description?: string; sortNo?: number; status?: string }) {
  const result = await getDb().careLevel.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { name: input.name, description: input.description, sortNo: input.sortNo, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'care', action: 'edit', bizType: 'level', bizId: id, summary: '更新护理等级' })
  return getDb().careLevel.findFirst({ where: { id } })
}

export async function deleteLevel(id: bigint) {
  const db = getDb()
  const [elders, assessments, admissions, contracts, plans, standards] = await Promise.all([
    db.eldElder.count({ where: { careLevelId: id, deleted: false } }),
    db.chkAssessment.count({ where: { suggestedCareLevelId: id, deleted: false } }),
    db.chkAdmission.count({ where: { careLevelId: id, deleted: false } }),
    db.chkContract.count({ where: { careLevelId: id, deleted: false } }),
    db.carePlan.count({ where: { careLevelId: id, deleted: false } }),
    db.feeStandard.count({ where: { careLevelId: id, deleted: false } }),
  ])
  blocked(elders + assessments + admissions + contracts + plans + standards, '护理等级已被使用，只能停用')
  const result = await db.careLevel.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'care', action: 'delete', bizType: 'level', bizId: id, summary: '删除护理等级' })
}

export async function saveLevel(input: { id?: string; version?: number; code: string; name: string; description?: string; sortNo?: number; status?: string }) {
  if (input.id) return updateLevel(BigInt(input.id), Number(input.version ?? 0), input)
  try {
    return await getDb().careLevel.create({ data: { orgId: org(), code: input.code, name: input.name, description: input.description, sortNo: input.sortNo ?? 0, status: 'enabled', createdBy: actor().userId } })
  } catch (error) {
    rethrow(error)
  }
}

export async function listItems() {
  return getDb().careItem.findMany({ where: { orgId: org(), deleted: false }, orderBy: { code: 'asc' } })
}

export async function updateItem(id: bigint, version: number, input: { name?: string; category?: string; defaultFrequency?: string; chargeable?: boolean; feeItemId?: string | null; status?: string }) {
  const result = await getDb().careItem.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      name: input.name,
      category: input.category,
      defaultFrequency: input.defaultFrequency,
      chargeable: input.chargeable,
      feeItemId: input.feeItemId ? BigInt(input.feeItemId) : input.feeItemId === null ? null : undefined,
      status: input.status,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'care', action: 'edit', bizType: 'item', bizId: id, summary: '更新护理项目' })
  return getDb().careItem.findFirst({ where: { id } })
}

export async function deleteItem(id: bigint) {
  const db = getDb()
  const [plans, services] = await Promise.all([
    db.carePlanItem.count({ where: { careItemId: id } }),
    db.careServiceRecord.count({ where: { careItemId: id, deleted: false } }),
  ])
  blocked(plans + services, '护理项目已被使用，只能停用')
  const result = await db.careItem.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'care', action: 'delete', bizType: 'item', bizId: id, summary: '删除护理项目' })
}

export async function saveItem(input: { id?: string; version?: number; code: string; name: string; category?: string; defaultFrequency?: string; chargeable?: boolean; feeItemId?: string; status?: string }) {
  if (input.id) return updateItem(BigInt(input.id), Number(input.version ?? 0), input)
  try {
    return await getDb().careItem.create({
      data: {
        orgId: org(),
        code: input.code,
        name: input.name,
        category: input.category,
        defaultFrequency: input.defaultFrequency,
        chargeable: input.chargeable ?? false,
        feeItemId: input.feeItemId ? BigInt(input.feeItemId) : null,
        status: input.status ?? 'enabled',
        createdBy: actor().userId,
      },
    })
  } catch (error) {
    rethrow(error)
  }
}

export async function listShifts() {
  return getDb().careShift.findMany({ where: { orgId: org(), deleted: false }, orderBy: { startTime: 'asc' } })
}

function clock(value: string | undefined) {
  return value ? new Date(`1970-01-01T${value}:00Z`) : undefined
}

export async function updateShift(id: bigint, version: number, input: { name?: string; startTime?: string; endTime?: string; crossMidnight?: boolean; status?: string }) {
  const result = await getDb().careShift.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      name: input.name,
      startTime: clock(input.startTime),
      endTime: clock(input.endTime),
      crossMidnight: input.crossMidnight,
      status: input.status,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'care', action: 'edit', bizType: 'shift', bizId: id, summary: '更新班次' })
  return getDb().careShift.findFirst({ where: { id } })
}

export async function deleteShift(id: bigint) {
  const db = getDb()
  const [schedules, tasks, froms, tos, events] = await Promise.all([
    db.careSchedule.count({ where: { shiftId: id, deleted: false } }),
    db.careTask.count({ where: { shiftId: id, deleted: false } }),
    db.careHandover.count({ where: { fromShiftId: id, deleted: false } }),
    db.careHandover.count({ where: { toShiftId: id, deleted: false } }),
    db.aeEvent.count({ where: { shiftId: id, deleted: false } }),
  ])
  blocked(schedules + tasks + froms + tos + events, '班次已被使用，只能停用')
  const result = await db.careShift.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'care', action: 'delete', bizType: 'shift', bizId: id, summary: '删除班次' })
}

export async function saveShift(input: { id?: string; version?: number; name: string; startTime: string; endTime: string; crossMidnight?: boolean; status?: string }) {
  if (input.id) return updateShift(BigInt(input.id), Number(input.version ?? 0), input)
  return getDb().careShift.create({
    data: {
      orgId: org(),
      name: input.name,
      startTime: new Date(`1970-01-01T${input.startTime}:00Z`),
      endTime: new Date(`1970-01-01T${input.endTime}:00Z`),
      crossMidnight: input.crossMidnight ?? false,
      status: input.status ?? 'enabled',
      createdBy: actor().userId,
    },
  })
}

export async function listSchedules(date?: string) {
  const employeeId = selfAssignee()
  return getDb().careSchedule.findMany({
    where: { orgId: org(), deleted: false, ...(date ? { scheduleDate: parseDate(date) } : {}), ...(employeeId ? { employeeId } : {}) },
    include: { shift: true, floor: true },
    orderBy: { scheduleDate: 'asc' },
  })
}

export async function createSchedule(input: { scheduleDate: string; shiftId: string; employeeId: string; floorId?: string }) {
  const employee = await getDb().hrEmployee.findFirst({ where: { id: BigInt(input.employeeId), deleted: false } })
  if (!employee || employee.status === 'left') throw new ApiError(400, '离职员工不可排班')
  const scheduleDate = parseDate(input.scheduleDate)
  const shiftId = BigInt(input.shiftId)
  const duplicated = await getDb().careSchedule.findFirst({
    where: { orgId: org(), deleted: false, scheduleDate, shiftId, employeeId: employee.id },
  })
  if (duplicated) throw new ApiError(409, '该员工此时段已有排班')
  try {
    const row = await getDb().careSchedule.create({
      data: {
        orgId: org(),
        scheduleDate,
        shiftId,
        employeeId: employee.id,
        floorId: input.floorId ? BigInt(input.floorId) : null,
        status: 'published',
        createdBy: actor().userId,
      },
    })
    await assignOpenTasks(getDb(), scheduleDate, row.floorId, row.shiftId, row.employeeId)
    await auditLog({ module: 'care', action: 'schedule', bizType: 'schedule', bizId: row.id, summary: input.scheduleDate })
    return row
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, '该员工此时段已有排班')
    rethrow(error)
  }
}

export async function substitute(id: bigint, input: { employeeId: string; reason: string }) {
  requireReason(input.reason, '替班必须填写原因')
  const schedule = await getDb().careSchedule.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!schedule) throw new ApiError(404, '排班不存在')
  await transaction(async (db) => {
    await db.careSchedule.update({
      where: { id },
      data: { employeeId: BigInt(input.employeeId), substituteFor: schedule.employeeId, adjustReason: input.reason, updatedBy: actor().userId },
    })
    await db.careTask.updateMany({
      where: { orgId: org(), scheduleDate: schedule.scheduleDate, shiftId: schedule.shiftId, assigneeId: schedule.employeeId, status: { in: ['pending', 'paused'] } },
      data: { assigneeId: BigInt(input.employeeId), updatedBy: actor().userId },
    })
  })
  await auditLog({ module: 'care', action: 'substitute', bizType: 'schedule', bizId: id, summary: '替班', reason: input.reason })
}

export async function listAssignments() {
  return getDb().careAssignment.findMany({ where: { orgId: org(), deleted: false }, orderBy: { startDate: 'desc' } })
}

export async function createAssignment(input: { elderId: string; employeeId: string; startDate: string; endDate?: string }) {
  const start = parseDate(input.startDate)
  const overlap = await getDb().careAssignment.findFirst({
    where: {
      orgId: org(),
      elderId: BigInt(input.elderId),
      assignRole: 'primary',
      status: 'active',
      deleted: false,
      startDate: { lte: input.endDate ? parseDate(input.endDate) : start },
      OR: [{ endDate: null }, { endDate: { gte: start } }],
    },
  })
  if (overlap) throw new ApiError(409, '区间重叠的主责只能有一人')
  return getDb().careAssignment.create({
    data: {
      orgId: org(),
      elderId: BigInt(input.elderId),
      employeeId: BigInt(input.employeeId),
      startDate: start,
      endDate: input.endDate ? parseDate(input.endDate) : null,
      createdBy: actor().userId,
    },
  })
}

export async function listPlans(admissionId?: string) {
  return getDb().carePlan.findMany({
    where: { orgId: org(), deleted: false, ...(admissionId ? { admissionId: BigInt(admissionId) } : {}) },
    include: { items: true },
    orderBy: { versionNo: 'desc' },
  })
}

export async function savePlan(input: { id?: string; admissionId: string; careLevelId?: string; effectiveFrom: string; items: { careItemId: string; frequency?: string; timeSlot?: string; requirement?: string }[] }) {
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  return transaction(async (db) => {
    const previous = input.id ? await db.carePlan.findFirst({ where: { id: BigInt(input.id) } }) : null
    const plan = await db.carePlan.create({
      data: {
        orgId: org(),
        admissionId: admission.id,
        elderId: admission.elderId,
        versionNo: (previous?.versionNo ?? 0) + 1,
        careLevelId: input.careLevelId ? BigInt(input.careLevelId) : admission.careLevelId,
        effectiveFrom: parseDate(input.effectiveFrom),
        status: 'draft',
        createdBy: actor().userId,
      },
    })
    for (const item of input.items) {
      await db.carePlanItem.create({
        data: { planId: plan.id, careItemId: BigInt(item.careItemId), frequency: item.frequency ?? 'daily', timeSlot: item.timeSlot, requirement: item.requirement },
      })
    }
    if (previous) {
      await db.carePlan.update({ where: { id: previous.id }, data: { effectiveTo: addDays(parseDate(input.effectiveFrom), -1), status: 'closed' } })
    }
    return plan
  })
}

export async function publishPlan(id: bigint) {
  const plan = await getDb().carePlan.findFirst({ where: { id, orgId: org(), deleted: false }, include: { items: true, admission: true } })
  if (!plan) throw new ApiError(404, '计划不存在')
  await transaction(async (db) => {
    const stale = await db.careTask.findMany({
      where: { planId: { not: id }, admissionId: plan.admissionId, status: 'pending', scheduleDate: { gte: plan.effectiveFrom }, records: { none: {} } },
      select: { id: true },
    })
    if (stale.length > 0) {
      await db.careTask.updateMany({ where: { id: { in: stale.map((item) => item.id) } }, data: { deleted: true } })
    }
    for (let offset = 0; offset < 7; offset += 1) {
      const day = addDays(plan.effectiveFrom, offset)
      if (plan.effectiveTo && day > plan.effectiveTo) break
      for (const item of plan.items) {
        const assigned = await resolveAssignee(db, plan.admission.bedId, day, item.timeSlot)
        await db.careTask.create({
          data: {
            orgId: org(),
            planId: plan.id,
            planItemId: item.id,
            admissionId: plan.admissionId,
            elderId: plan.elderId,
            bedId: plan.admission.bedId,
            scheduleDate: day,
            shiftId: assigned.shiftId,
            assigneeId: assigned.assigneeId,
            dueTime: assigned.dueTime,
            status: 'pending',
            createdBy: actor().userId,
          },
        })
      }
    }
    await db.carePlan.update({ where: { id }, data: { status: 'active', updatedBy: actor().userId } })
  })
  await auditLog({ module: 'care', action: 'publish', bizType: 'plan', bizId: id, summary: '发布护理计划' })
}

export async function listTasks(query: { date?: string; floorId?: string; status?: string; scope?: 'mine' | 'team' } = {}) {
  const canViewAll = actor().permissions.has('care:plan:view') && actor().dataScope !== 'self'
  const wantTeam = query.scope === 'team' || (query.scope == null && canViewAll)
  const mine = !wantTeam || !canViewAll
  if (mine && !actor().employeeId) {
    if (actor().dataScope === 'self') throw new ApiError(403, '当前账号未绑定员工')
    return []
  }
  const rows = await getDb().careTask.findMany({
    where: {
      orgId: org(),
      deleted: false,
      ...(query.date ? { scheduleDate: parseDate(query.date) } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(mine ? { assigneeId: actor().employeeId ?? 0n } : {}),
      ...(query.floorId ? { bed: { room: { floorId: BigInt(query.floorId) } } } : {}),
    },
    orderBy: [{ dueTime: 'asc' }, { id: 'asc' }],
    include: {
      records: { where: { correctsId: null, deleted: false }, take: 1 },
      elder: { select: { name: true } },
      bed: { include: { room: { include: { floor: { include: { building: true } } } } } },
      planItem: { include: { careItem: true } },
      shift: true,
    },
  })
  return rows.map((row) => ({
    id: row.id,
    scheduleDate: row.scheduleDate,
    status: row.status,
    dueTime: row.dueTime,
    elderId: row.elderId,
    elderName: row.elder.name,
    admissionId: row.admissionId,
    bedId: row.bedId,
    bedLabel: bedLabel(row.bed),
    floorId: row.bed?.room.floorId ?? null,
    itemName: row.planItem?.careItem.name ?? '护理',
    requirement: row.planItem?.requirement ?? null,
    shiftName: row.shift?.name ?? null,
    skipReason: row.skipReason,
    records: row.records.map((record) => ({ id: record.id })),
  }))
}

export async function completeTask(id: bigint, input: { executedAt?: string; remark?: string }) {
  try {
    const task = await getDb().careTask.findFirst({ where: { id, orgId: org(), deleted: false } })
    if (!task) throw new ApiError(404, '任务不存在')
    if (task.status !== 'pending') throw new ApiError(409, '任务不能登记')
    if (actor().dataScope === 'self' && !actor().employeeId) throw new ApiError(403, '当前账号未绑定员工')
    if (actor().dataScope === 'self' && task.assigneeId !== actor().employeeId) throw new ApiError(403, '只能登记自己的任务')
    const row = await transaction(async (db) => {
      const exists = await db.careRecord.findFirst({ where: { taskId: id, correctsId: null, deleted: false } })
      if (exists) throw new ApiError(409, '任务已登记')
      const record = await db.careRecord.create({
        data: {
          orgId: org(),
          taskId: id,
          elderId: task.elderId,
          executorId: actor().employeeId,
          executedAt: input.executedAt ? new Date(input.executedAt) : new Date(),
          recordedAt: new Date(),
          result: 'done',
          remark: input.remark,
          createdBy: actor().userId,
        },
      })
      await db.careTask.update({ where: { id }, data: { status: 'done', updatedBy: actor().userId } })
      return record
    })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function skipTask(id: bigint, reason: string) {
  requireReason(reason, '未执行必须选择原因')
  const task = await getDb().careTask.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!task) throw new ApiError(404, '任务不存在')
  if (task.status !== 'pending') throw new ApiError(409, '任务不能登记')
  if (actor().dataScope === 'self' && !actor().employeeId) throw new ApiError(403, '当前账号未绑定员工')
  if (actor().dataScope === 'self' && task.assigneeId !== actor().employeeId) throw new ApiError(403, '只能登记自己的任务')
  const result = await getDb().careTask.updateMany({ where: { id, orgId: org(), status: 'pending', deleted: false }, data: { status: 'skipped', skipReason: reason, updatedBy: actor().userId } })
  if (result.count === 0) throw new ApiError(409, '任务不能重复登记')
}

export async function correctRecord(id: bigint, input: { remark?: string; reason: string }) {
  requireReason(input.reason, '更正必须填写原因')
  const original = await getDb().careRecord.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!original) throw new ApiError(404, '记录不存在')
  return getDb().careRecord.create({
    data: {
      orgId: org(),
      taskId: original.taskId,
      elderId: original.elderId,
      executorId: actor().employeeId,
      executedAt: original.executedAt,
      recordedAt: new Date(),
      result: original.result,
      remark: input.remark,
      correctsId: original.id,
      correctReason: input.reason,
      createdBy: actor().userId,
    },
  })
}

export async function listLeaves() {
  const rows = await getDb().careLeave.findMany({
    where: { orgId: org(), deleted: false },
    orderBy: { startAt: 'desc' },
    include: { admission: { include: { elder: true, bed: { include: { room: { include: { floor: { include: { building: true } } } } } } } } },
  })
  return rows.map((row) => ({
    ...row,
    elderId: row.admission.elderId,
    elderName: row.admission.elder.name,
    admissionStatus: row.admission.status,
    bedLabel: bedLabel(row.admission.bed),
  }))
}

export async function createLeave(input: { admissionId: string; leaveType?: string; startAt: string; expectedReturnAt?: string; keepBed?: boolean; reason?: string }) {
  await assertOrgWritable()
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  if (admission.status !== 'in_residence') throw new ApiError(400, '当前入住不能请假')
  const away = await getDb().careLeave.findFirst({ where: { admissionId: admission.id, status: 'away', deleted: false } })
  if (away) throw new ApiError(400, '已有未返院请假')
  const keepBed = input.keepBed ?? true
  let row
  try {
    row = await transaction(async (db) => {
    const leave = await db.careLeave.create({
      data: {
        orgId: org(),
        admissionId: admission.id,
        leaveType: input.leaveType ?? 'personal',
        startAt: new Date(input.startAt),
        expectedReturnAt: input.expectedReturnAt ? new Date(input.expectedReturnAt) : null,
        keepBed,
        reason: input.reason,
        status: 'away',
        createdBy: actor().userId,
      },
    })
    await db.chkAdmission.update({ where: { id: admission.id }, data: { status: 'on_leave' } })
    await db.careTask.updateMany({
      where: { admissionId: admission.id, status: 'pending', scheduleDate: { gte: parseDate(input.startAt) } },
      data: { status: 'paused' },
    })
    return leave
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(400, '已有未返院请假')
    throw error
  }
  await auditLog({ module: 'care', action: 'leave', bizType: 'leave', bizId: row.id, summary: '请假' })
  return row
}

export async function returnLeave(id: bigint, input: { actualReturnAt?: string } = {}) {
  const leave = await getDb().careLeave.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!leave) throw new ApiError(404, '请假不存在')
  if (leave.status !== 'away') throw new ApiError(400, '请假已返院')
  const actual = input.actualReturnAt ? new Date(input.actualReturnAt) : new Date()
  if (Number.isNaN(actual.getTime())) throw new ApiError(400, '返院时间不正确')
  if (actual < leave.startAt) throw new ApiError(400, '返院时间不得早于离院时间')
  await transaction(async (db) => {
    const updated = await db.careLeave.updateMany({
      where: { id, status: 'away', deleted: false },
      data: { status: 'returned', actualReturnAt: actual, updatedBy: actor().userId },
    })
    if (updated.count === 0) throw new ApiError(409, '请假已返院')
    await db.chkAdmission.update({ where: { id: leave.admissionId }, data: { status: 'in_residence' } })
    await db.careTask.updateMany({
      where: { admissionId: leave.admissionId, status: 'paused', scheduleDate: { gte: parseDate(actual.toISOString()) } },
      data: { status: 'pending' },
    })
  })
}

export async function approveChange(input: { admissionId: string; changeType: string; afterData: unknown; effectiveDate: string; reason: string }) {
  requireReason(input.reason, '请填写变更原因')
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  const row = await transaction(async (db) => {
    const change = await db.careChange.create({
      data: {
        orgId: org(),
        admissionId: admission.id,
        changeType: input.changeType,
        beforeData: { careLevelId: admission.careLevelId?.toString() ?? null },
        afterData: input.afterData ?? {},
        effectiveDate: parseDate(input.effectiveDate),
        reason: input.reason,
        status: 'approved',
        approverId: actor().userId,
        createdBy: actor().userId,
      },
    })
    if (input.changeType === 'level') {
      const payload = input.afterData as { careLevelId?: string }
      if (!payload.careLevelId) throw new ApiError(400, '请选择护理等级')
      const effective = parseDate(input.effectiveDate)
      await db.chkAdmission.update({ where: { id: admission.id }, data: { careLevelId: BigInt(payload.careLevelId) } })
      const openPlans = await db.feeElderPlan.findMany({ where: { admissionId: admission.id, deleted: false, OR: [{ endDate: null }, { endDate: { gte: effective } }] } })
      for (const plan of openPlans) {
        await db.feeElderPlan.update({ where: { id: plan.id }, data: { endDate: addDays(effective, -1) } })
        await db.feeElderPlan.create({
          data: {
            orgId: org(),
            admissionId: admission.id,
            feeItemId: plan.feeItemId,
            price: plan.price,
            chargeCycle: plan.chargeCycle,
            startDate: effective,
            source: 'care-change',
            createdBy: actor().userId,
          },
        })
      }
    }
    return change
  })
  await auditLog({ module: 'care', action: 'change', bizType: 'change', bizId: row.id, summary: input.changeType, reason: input.reason })
  return row
}

export async function listItemOptions() {
  return getDb().careItem.findMany({
    where: { orgId: org(), deleted: false, status: 'enabled' },
    select: { id: true, code: true, name: true, category: true, chargeable: true },
    orderBy: { code: 'asc' },
  })
}

export async function createServiceRecord(input: { admissionId: string; careItemId: string; quantity: string; remark?: string }) {
  await assertOrgWritable()
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  if (admission.status !== 'in_residence' && admission.status !== 'on_leave') throw new ApiError(400, '当前入住不能登记护理')
  const item = await getDb().careItem.findFirst({ where: { id: BigInt(input.careItemId), orgId: org(), deleted: false, status: 'enabled' } })
  if (!item) throw new ApiError(400, '护理项目不可用')
  const quantity = Number(input.quantity)
  if (!(quantity > 0)) throw new ApiError(400, '数量必须大于 0')
  const row = await getDb().careServiceRecord.create({
    data: {
      orgId: org(),
      admissionId: admission.id,
      elderId: admission.elderId,
      careItemId: item.id,
      serviceAt: new Date(),
      quantity: quantity.toFixed(2),
      executorId: actor().employeeId,
      chargeable: item.chargeable,
      remark: input.remark,
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'care', action: 'service', bizType: 'service', bizId: row.id, summary: '护理项目登记' })
  return row
}

export async function listHandovers() {
  const employeeId = selfAssignee()
  return getDb().careHandover.findMany({
    where: {
      orgId: org(),
      deleted: false,
      ...(employeeId ? { OR: [{ fromEmployeeId: employeeId }, { toEmployeeId: employeeId }] } : {}),
    },
    include: { items: true },
    orderBy: { shiftDate: 'desc' },
  })
}

export async function createHandover(input: { shiftDate: string; fromShiftId: string; toShiftId: string; fromEmployeeId: string; toEmployeeId: string; summary?: string; items: { itemType: string; bizId?: string; content: string }[] }) {
  const row = await transaction(async (db) => {
    const handover = await db.careHandover.create({
      data: {
        orgId: org(),
        shiftDate: parseDate(input.shiftDate),
        fromShiftId: BigInt(input.fromShiftId),
        toShiftId: BigInt(input.toShiftId),
        fromEmployeeId: BigInt(input.fromEmployeeId),
        toEmployeeId: BigInt(input.toEmployeeId),
        summary: input.summary,
        status: 'draft',
        createdBy: actor().userId,
      },
    })
    for (const item of input.items) {
      await db.careHandoverItem.create({
        data: { handoverId: handover.id, itemType: item.itemType, bizId: item.bizId ? BigInt(item.bizId) : null, content: item.content },
      })
    }
    return handover
  })
  await auditLog({ module: 'care', action: 'handover', bizType: 'handover', bizId: row.id, summary: '交接班' })
  return row
}

export async function confirmHandover(id: bigint) {
  const row = await getDb().careHandover.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!row) throw new ApiError(404, '交接不存在')
  if (row.status !== 'draft') throw new ApiError(409, '交接已确认')
  if (!actor().employeeId) throw new ApiError(403, '当前账号未绑定员工')
  if (row.toEmployeeId !== actor().employeeId) throw new ApiError(403, '只能由接班人确认')
  const result = await getDb().careHandover.updateMany({
    where: { id, orgId: org(), status: 'draft', deleted: false },
    data: { status: 'confirmed', confirmedAt: new Date(), updatedBy: actor().userId },
  })
  if (result.count === 0) throw new ApiError(409, '交接已确认')
  await auditLog({ module: 'care', action: 'confirm', bizType: 'handover', bizId: id, summary: '确认交接' })
}

async function assignOpenTasks(db: Db, scheduleDate: Date, floorId: bigint | null, shiftId: bigint, employeeId: bigint) {
  const shift = await db.careShift.findFirst({ where: { id: shiftId, deleted: false } })
  if (!shift) return
  const tasks = await db.careTask.findMany({
    where: {
      orgId: org(),
      deleted: false,
      scheduleDate,
      status: { in: ['pending', 'paused'] },
      assigneeId: null,
      ...(floorId ? { bed: { room: { floorId } } } : {}),
    },
    include: { planItem: true, bed: { include: { room: true } } },
  })
  for (const task of tasks) {
    const slot = parseSlot(task.planItem?.timeSlot)
    if (slot != null && !shiftCovers(shift, slot)) continue
    if (!floorId && task.bed?.room.floorId) {
      const specific = await db.careSchedule.findFirst({
        where: { orgId: org(), deleted: false, scheduleDate, floorId: task.bed.room.floorId, status: 'published' },
      })
      if (specific) continue
    }
    const minutes = slot ?? clockMinutes(shift.startTime)
    await db.careTask.update({
      where: { id: task.id },
      data: {
        shiftId,
        assigneeId: employeeId,
        dueTime: dueOn(scheduleDate, minutes, shift.crossMidnight, clockMinutes(shift.startTime)),
        updatedBy: actor().userId,
      },
    })
  }
}

export async function currentShift() {
  const employeeId = actor().employeeId
  if (!employeeId) return null
  const now = new Date()
  const today = parseDate(now.toISOString())
  const yesterday = addDays(today, -1)
  const rows = await getDb().careSchedule.findMany({
    where: { orgId: org(), employeeId, deleted: false, scheduleDate: { in: [today, yesterday] } },
    include: { shift: true, floor: true },
  })
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  const todayText = today.toISOString().slice(0, 10)
  const yesterdayText = yesterday.toISOString().slice(0, 10)
  const active = rows.find((row) => {
    const date = row.scheduleDate.toISOString().slice(0, 10)
    const start = clockMinutes(row.shift.startTime)
    const end = clockMinutes(row.shift.endTime)
    if (row.shift.crossMidnight) {
      if (date === todayText && minutes >= start) return true
      if (date === yesterdayText && minutes < end) return true
      return false
    }
    return date === todayText && minutes >= start && minutes < end
  }) ?? rows.find((row) => row.scheduleDate.toISOString().slice(0, 10) === todayText) ?? null
  if (!active) return null
  return {
    scheduleId: active.id,
    scheduleDate: active.scheduleDate.toISOString().slice(0, 10),
    shiftId: active.shiftId,
    shiftName: active.shift.name,
    startTime: clockText(active.shift.startTime),
    endTime: clockText(active.shift.endTime),
    crossMidnight: active.shift.crossMidnight,
    floorId: active.floorId,
    floorName: active.floor?.name ?? null,
  }
}

export async function handoverSuggestions(shiftDate: string) {
  const date = parseDate(shiftDate)
  const self = actor().dataScope === 'self'
  const tasks = await listTasks({ date: shiftDate, scope: self ? 'mine' : 'team' })
  const openTasks = tasks.filter((task) => task.status === 'pending' || task.status === 'paused')
  let elderIds: bigint[] | null = null
  if (self) {
    const employeeId = actor().employeeId
    if (!employeeId) throw new ApiError(403, '当前账号未绑定员工')
    const assignments = await getDb().careAssignment.findMany({
      where: {
        orgId: org(),
        employeeId,
        deleted: false,
        status: 'active',
        startDate: { lte: date },
        OR: [{ endDate: null }, { endDate: { gte: date } }],
      },
      select: { elderId: true },
    })
    elderIds = [...new Set([...openTasks.map((task) => task.elderId), ...assignments.map((item) => item.elderId)])]
  }
  const [events, leaves, shifts, employees] = await Promise.all([
    getDb().aeEvent.findMany({
      where: { orgId: org(), deleted: false, status: { in: ['reported', 'following'] }, ...(elderIds ? { elderId: { in: elderIds } } : {}) },
      orderBy: { occurAt: 'desc' },
      take: 50,
      include: { elder: true },
    }),
    getDb().careLeave.findMany({
      where: { orgId: org(), deleted: false, status: 'away', ...(elderIds ? { admission: { elderId: { in: elderIds } } } : {}) },
      include: { admission: { include: { elder: true } } },
      orderBy: { expectedReturnAt: 'asc' },
    }),
    getDb().careShift.findMany({ where: { orgId: org(), deleted: false, status: 'enabled' }, orderBy: { startTime: 'asc' } }),
    getDb().hrEmployee.findMany({ where: { orgId: org(), deleted: false, status: 'active' }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ])
  return {
    shiftDate: date.toISOString().slice(0, 10),
    tasks: openTasks.map((task) => ({ itemType: 'task', bizId: task.id, content: `${task.elderName} ${task.itemName} 未完成` })),
    events: events.map((event) => ({ itemType: 'event', bizId: event.id, content: `${event.elder?.name ?? '事件'} ${event.eventNo} 未结` })),
    leaves: leaves.map((leave) => ({ itemType: 'leave', bizId: leave.id, content: `${leave.admission.elder.name} 预计返院 ${leave.expectedReturnAt?.toISOString() ?? '-'}` })),
    shifts,
    employees,
  }
}
