import { actor, hasPerm } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { addDays, parseDate } from '../lib/ids.js'
import { getDb } from '../repositories/db.js'
import { currentShift, listTasks } from './care.js'

const org = () => actor().orgId

const SUMMARY_PERMS = ['eld:profile:view', 'care:task:execute', 'med:order:view', 'diet:plan:view', 'diet:delivery:sign', 'ae:event:view', 'chk:assess:view', 'chk:assess:create']

function todayText(): string {
  return new Date().toISOString().slice(0, 10)
}

async function scopedElderIds(employeeId: bigint, dateText: string): Promise<bigint[]> {
  const date = parseDate(dateText)
  const [assignments, tasks] = await Promise.all([
    getDb().careAssignment.findMany({
      where: {
        orgId: org(),
        employeeId,
        deleted: false,
        status: 'active',
        startDate: { lte: date },
        OR: [{ endDate: null }, { endDate: { gte: date } }],
      },
      select: { elderId: true },
    }),
    getDb().careTask.findMany({
      where: { orgId: org(), assigneeId: employeeId, deleted: false, scheduleDate: date },
      select: { elderId: true },
    }),
  ])
  return [...new Set([...assignments, ...tasks].map((row) => row.elderId))]
}

export async function profile() {
  const userId = actor().userId
  const user = await getDb().sysUser.findFirst({
    where: { id: userId, deleted: false },
    select: {
      username: true,
      displayName: true,
      phone: true,
      email: true,
      status: true,
      lastLoginAt: true,
      employeeId: true,
    },
  })
  if (!user || user.status !== 'enabled') throw new ApiError(401, '账号已停用')
  const roleRows = await getDb().sysUserRole.findMany({
    where: { userId, orgId: org(), deleted: false },
    include: { role: true },
  })
  let employee: {
    empNo: string
    name: string
    gender: string | null
    phone: string | null
    deptName: string | null
    positionName: string | null
    hireDate: Date | null
    qualification: string | null
    status: string
    idCard: string | null
  } | null = null
  if (user.employeeId) {
    const row = await getDb().hrEmployee.findFirst({
      where: { id: user.employeeId, deleted: false },
      include: { department: true, position: true },
    })
    if (row) {
      employee = {
        empNo: row.empNo,
        name: row.name,
        gender: row.gender,
        phone: row.phone,
        deptName: row.department && !row.department.deleted ? row.department.name : null,
        positionName: row.position && !row.position.deleted ? row.position.name : null,
        hireDate: row.hireDate,
        qualification: row.qualification,
        status: row.status,
        idCard: row.idCard,
      }
    }
  }
  return {
    account: {
      username: user.username,
      displayName: user.displayName,
      phone: user.phone,
      email: user.email,
      status: user.status,
      roles: roleRows.filter((row) => !row.role.deleted).map((row) => row.role.name),
      lastLoginAt: user.lastLoginAt,
    },
    employee,
  }
}

export async function workbench() {
  const shift = await currentShift()
  const date = shift?.scheduleDate ?? todayText()
  const perms = actor().permissions
  const counts: Record<string, number> = {}
  if (perms.has('care:task:execute')) {
    const mine = await listTasks({ date, status: 'pending', scope: 'mine' })
    counts.tasks = mine.length
  }
  if (perms.has('care:plan:view') && actor().dataScope !== 'self') {
    const team = await listTasks({ date, status: 'pending', scope: 'team' })
    counts.teamTasks = team.length
  }
  if (perms.has('care:handover:view')) {
    const employeeId = actor().dataScope === 'self' ? actor().employeeId : undefined
    counts.handovers = await getDb().careHandover.count({
      where: {
        orgId: org(),
        deleted: false,
        status: 'draft',
        ...(employeeId ? { OR: [{ fromEmployeeId: employeeId }, { toEmployeeId: employeeId }] } : {}),
      },
    })
  }
  if (perms.has('ae:event:view')) {
    const employeeId = actor().employeeId
    const elderIds = actor().dataScope === 'self' && employeeId ? await scopedElderIds(employeeId, date) : null
    if (actor().dataScope === 'self' && !actor().employeeId) counts.events = 0
    else {
      counts.events = await getDb().aeEvent.count({
        where: { orgId: org(), deleted: false, status: { in: ['reported', 'following'] }, ...(elderIds ? { elderId: { in: elderIds } } : {}) },
      })
    }
  }
  if (perms.has('bed:board:view')) {
    counts.cleaning = await getDb().vBedBoard.count({ where: { orgId: org(), status: 'to_clean' } })
  }
  if (perms.has('diet:delivery:sign')) {
    counts.deliveries = await getDb().dietDelivery.count({
      where: { orgId: org(), deleted: false, deliveryDate: parseDate(todayText()), status: 'pending' },
    })
  }
  if (perms.has('med:order:view')) {
    const { todos } = await listMedTodoCount(todayText())
    counts.meds = todos
  }
  if (perms.has('care:leave:view')) {
    const start = parseDate(todayText())
    const end = addDays(start, 1)
    counts.returns = await getDb().careLeave.count({
      where: { orgId: org(), deleted: false, status: 'away', expectedReturnAt: { gte: start, lt: end } },
    })
  }
  const institution = await getDb().orgInstitution.findFirst({ where: { id: org(), deleted: false } })
  return {
    orgName: institution?.name ?? '',
    employeeId: actor().employeeId,
    shift,
    date,
    counts,
  }
}

async function listMedTodoCount(date: string): Promise<{ todos: number }> {
  const day = parseDate(date)
  const orders = await getDb().medOrder.findMany({
    where: {
      orgId: org(),
      deleted: false,
      status: 'active',
      startDate: { lte: day },
      OR: [{ endDate: null }, { endDate: { gte: day } }],
    },
    include: { items: { include: { dispenses: { where: { deleted: false } } } } },
  })
  let todos = 0
  for (const order of orders) {
    for (const item of order.items) {
      if (item.status !== 'active') continue
      const points = (item.timePoints ?? '').split(',').map((part) => part.trim()).filter((part) => /^\d{2}:\d{2}$/.test(part))
      for (const point of points) {
        const slot = `${date} ${point}`
        if (!item.dispenses.some((row) => row.planSlot === slot)) todos += 1
      }
    }
  }
  return { todos }
}

function assertSummaryAccess(): void {
  if (!SUMMARY_PERMS.some((code) => hasPerm(code))) throw new ApiError(403, '没有权限')
}

export async function searchElders(keyword?: string) {
  assertSummaryAccess()
  const text = keyword?.trim() ?? ''
  let allowed: bigint[] | null = null
  if (actor().dataScope === 'self') {
    const employeeId = actor().employeeId
    if (!employeeId) throw new ApiError(403, '当前账号未绑定员工')
    const shift = await currentShift()
    allowed = await scopedElderIds(employeeId, shift?.scheduleDate ?? todayText())
  }
  const rows = await getDb().eldElder.findMany({
    where: {
      orgId: org(),
      deleted: false,
      ...(allowed ? { id: { in: allowed } } : {}),
      ...(text
        ? {
          OR: [
            { name: { contains: text } },
            { admissions: { some: { deleted: false, bed: { bedNo: { contains: text } } } } },
            { admissions: { some: { deleted: false, bed: { room: { roomNo: { contains: text } } } } } },
          ],
        }
        : {}),
    },
    take: 30,
    orderBy: { name: 'asc' },
    include: {
      admissions: {
        where: { deleted: false, status: { in: ['in_residence', 'on_leave'] } },
        take: 1,
        include: { bed: { include: { room: { include: { floor: { include: { building: true } } } } } }, careLevel: true },
      },
    },
  })
  return Promise.all(rows.map((row) => presentElder(row.id, row)))
}

export async function elderSummary(id: bigint) {
  assertSummaryAccess()
  if (actor().dataScope === 'self') {
    const employeeId = actor().employeeId
    if (!employeeId) throw new ApiError(403, '当前账号未绑定员工')
    const shift = await currentShift()
    const allowed = await scopedElderIds(employeeId, shift?.scheduleDate ?? todayText())
    if (!allowed.some((item) => item === id)) throw new ApiError(403, '只能查看负责的老人')
  }
  const row = await getDb().eldElder.findFirst({
    where: { id, orgId: org(), deleted: false },
    include: {
      admissions: {
        where: { deleted: false, status: { in: ['in_residence', 'on_leave'] } },
        take: 1,
        include: { bed: { include: { room: { include: { floor: { include: { building: true } } } } } }, careLevel: true },
      },
      contacts: { where: { deleted: false }, orderBy: { sortNo: 'asc' } },
    },
  })
  if (!row) throw new ApiError(404, '老人不存在')
  return presentElder(id, row)
}

async function presentElder(id: bigint, row: {
  id: bigint
  name: string
  allergy: string | null
  admissions: {
    id: bigint
    status: string
    careLevel: { name: string } | null
    bed: { bedNo: string; room: { roomNo: string; floor: { name: string; building: { name: string } } } }
  }[]
  contacts?: { name: string; relation: string | null; phone: string | null; isEmergency: boolean }[]
}) {
  const admission = row.admissions[0]
  const bed = admission?.bed
  const showProfile = hasPerm('eld:profile:view')
  const showCare = showProfile || hasPerm('care:task:execute') || hasPerm('care:plan:view')
  const showAllergy = showProfile || hasPerm('care:task:execute') || hasPerm('med:order:view')
  const showDiet = hasPerm('diet:plan:view') || hasPerm('diet:delivery:sign') || hasPerm('diet:taboo:view')
  const [taboos, plans] = showDiet
    ? await Promise.all([
      getDb().dietTaboo.findMany({ where: { orgId: org(), elderId: id, deleted: false } }),
      getDb().dietElderPlan.findMany({ where: { orgId: org(), elderId: id, deleted: false, status: 'active' } }),
    ])
    : [[], []]
  return {
    id: row.id,
    name: row.name,
    admissionId: admission?.id ?? null,
    admissionStatus: admission?.status ?? null,
    bedLabel: bed ? `${bed.room.floor.building.name} ${bed.room.floor.name} ${bed.room.roomNo}-${bed.bedNo}` : null,
    careLevel: showCare ? admission?.careLevel?.name ?? null : null,
    allergy: showAllergy ? row.allergy : null,
    taboos: showDiet ? taboos.map((item) => item.content) : [],
    dietPlans: showDiet ? plans.map((item) => item.dietType) : [],
    contacts: showProfile ? (row.contacts ?? []).map((item) => ({ name: item.name, relation: item.relation, phone: item.phone, isEmergency: item.isEmergency })) : [],
    canMedical: hasPerm('eld:medical:view'),
    canExam: hasPerm('eld:exam:view'),
  }
}
