import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { withElderName } from '../lib/elder-name.js'
import { addDays, parseDate } from '../lib/ids.js'
import { getDb, isUniqueViolation, rethrow, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'

const org = () => actor().orgId

function selfAssignee() {
  return actor().dataScope === 'self' ? actor().employeeId ?? 0n : undefined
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
        await db.careTask.create({
          data: {
            orgId: org(),
            planId: plan.id,
            planItemId: item.id,
            admissionId: plan.admissionId,
            elderId: plan.elderId,
            bedId: plan.admission.bedId,
            scheduleDate: day,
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

export async function listTasks(date?: string) {
  const assigneeId = selfAssignee()
  const canViewAll = actor().permissions.has('care:plan:view') && actor().dataScope !== 'self'
  const rows = await getDb().careTask.findMany({
    where: {
      orgId: org(),
      deleted: false,
      ...(date ? { scheduleDate: parseDate(date) } : {}),
      ...(canViewAll ? {} : { assigneeId: assigneeId ?? actor().employeeId ?? 0n }),
    },
    orderBy: { dueTime: 'asc' },
    include: { records: { where: { correctsId: null, deleted: false }, take: 1 } },
  })
  return withElderName(rows)
}

export async function completeTask(id: bigint, input: { executedAt?: string; remark?: string }) {
  try {
    const task = await getDb().careTask.findFirst({ where: { id, orgId: org(), deleted: false } })
    if (!task) throw new ApiError(404, '任务不存在')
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
  return getDb().careLeave.findMany({ where: { orgId: org(), deleted: false }, orderBy: { startAt: 'desc' } })
}

export async function createLeave(input: { admissionId: string; leaveType?: string; startAt: string; expectedReturnAt?: string; keepBed?: boolean; reason?: string }) {
  await assertOrgWritable()
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  const keepBed = input.keepBed ?? true
  const row = await transaction(async (db) => {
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
  await auditLog({ module: 'care', action: 'leave', bizType: 'leave', bizId: row.id, summary: '请假' })
  return row
}

export async function returnLeave(id: bigint) {
  const leave = await getDb().careLeave.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!leave) throw new ApiError(404, '请假不存在')
  await transaction(async (db) => {
    await db.careLeave.update({ where: { id }, data: { status: 'returned', actualReturnAt: new Date(), updatedBy: actor().userId } })
    await db.chkAdmission.update({ where: { id: leave.admissionId }, data: { status: 'in_residence' } })
    await db.careTask.updateMany({
      where: { admissionId: leave.admissionId, status: 'paused', scheduleDate: { gte: parseDate(new Date().toISOString()) } },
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

export async function createServiceRecord(input: { admissionId: string; careItemId: string; quantity: string; chargeable?: boolean; remark?: string }) {
  await assertOrgWritable()
  const admission = await getDb().chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org() } })
  if (!admission) throw new ApiError(404, '入住不存在')
  const row = await getDb().careServiceRecord.create({
    data: {
      orgId: org(),
      admissionId: admission.id,
      elderId: admission.elderId,
      careItemId: BigInt(input.careItemId),
      serviceAt: new Date(),
      quantity: input.quantity,
      executorId: actor().employeeId,
      chargeable: input.chargeable ?? false,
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
  await getDb().careHandover.updateMany({
    where: { id, orgId: org(), status: 'draft', deleted: false },
    data: { status: 'confirmed', confirmedAt: new Date(), updatedBy: actor().userId },
  })
  await auditLog({ module: 'care', action: 'confirm', bizType: 'handover', bizId: id, summary: '确认交接' })
}
