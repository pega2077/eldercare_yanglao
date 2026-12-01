import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { removed, blocked } from '../lib/revise.js'
import { getDb, rethrow } from '../repositories/db.js'
import { auditLog } from './audit.js'
import { parseDate } from '../lib/ids.js'

function pageArgs(page: number, pageSize: number) {
  return { skip: (page - 1) * pageSize, take: pageSize }
}

async function assertDepartmentAssignable(deptId: string | null | undefined) {
  if (!deptId) return
  const department = await getDb().hrDepartment.findFirst({ where: { id: BigInt(deptId), orgId: actor().orgId, deleted: false } })
  if (!department) throw new ApiError(400, '部门不存在')
  if (department.status !== 'enabled') throw new ApiError(400, '不能选择已停用的部门')
}

export async function listDepartments() {
  return getDb().hrDepartment.findMany({ where: { orgId: actor().orgId, deleted: false }, orderBy: { code: 'asc' } })
}

export async function createDepartment(input: { code: string; name: string; parentId?: string }) {
  try {
    const row = await getDb().hrDepartment.create({
      data: {
        orgId: actor().orgId,
        parentId: input.parentId ? BigInt(input.parentId) : null,
        code: input.code,
        name: input.name,
        status: 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'hr', action: 'create', bizType: 'department', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updateDepartment(id: bigint, version: number, input: { name?: string; status?: string }) {
  const result = await getDb().hrDepartment.updateMany({
    where: { id, orgId: actor().orgId, version, deleted: false },
    data: { ...input, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  await auditLog({ module: 'hr', action: 'edit', bizType: 'department', bizId: id, summary: '更新部门' })
  return getDb().hrDepartment.findFirst({ where: { id } })
}

export async function deleteDepartment(id: bigint) {
  const db = getDb()
  const [children, employees] = await Promise.all([
    db.hrDepartment.count({ where: { parentId: id, deleted: false } }),
    db.hrEmployee.count({ where: { deptId: id, deleted: false } }),
  ])
  blocked(children + employees, '部门下仍有下级或员工，不能删除')
  const result = await db.hrDepartment.updateMany({
    where: { id, orgId: actor().orgId, deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'hr', action: 'delete', bizType: 'department', bizId: id, summary: '删除部门' })
}

export async function listPositions() {
  return getDb().hrPosition.findMany({ where: { orgId: actor().orgId, deleted: false }, orderBy: { code: 'asc' } })
}

export async function createPosition(input: { code: string; name: string; duties?: string }) {
  try {
    const row = await getDb().hrPosition.create({
      data: { orgId: actor().orgId, code: input.code, name: input.name, duties: input.duties, status: 'enabled', createdBy: actor().userId },
    })
    await auditLog({ module: 'hr', action: 'create', bizType: 'position', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updatePosition(id: bigint, version: number, input: { name?: string; duties?: string; status?: string }) {
  const result = await getDb().hrPosition.updateMany({
    where: { id, orgId: actor().orgId, version, deleted: false },
    data: { ...input, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  await auditLog({ module: 'hr', action: 'edit', bizType: 'position', bizId: id, summary: '更新岗位' })
  return getDb().hrPosition.findFirst({ where: { id } })
}

export async function deletePosition(id: bigint) {
  const used = await getDb().hrEmployee.count({ where: { positionId: id, deleted: false } })
  if (used > 0) throw new ApiError(400, '岗位已被员工引用，只能停用')
  await getDb().hrPosition.updateMany({ where: { id, orgId: actor().orgId, deleted: false }, data: { deleted: true, updatedBy: actor().userId } })
  await auditLog({ module: 'hr', action: 'delete', bizType: 'position', bizId: id, summary: '删除岗位' })
}

export async function listEmployees(query: { page: number; pageSize: number; keyword?: string }) {
  const where = {
    orgId: actor().orgId,
    deleted: false,
    ...(query.keyword ? { OR: [{ name: { contains: query.keyword } }, { empNo: { contains: query.keyword } }] } : {}),
  }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.hrEmployee.count({ where }),
    db.hrEmployee.findMany({ where, ...pageArgs(query.page, query.pageSize), orderBy: { empNo: 'asc' } }),
  ])
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    list,
  }
}

export async function createEmployee(input: {
  empNo: string
  name: string
  deptId?: string
  positionId?: string
  gender?: string
  idCard?: string
  phone?: string
  hireDate?: string
  qualification?: string
}) {
  await assertDepartmentAssignable(input.deptId)
  try {
    const row = await getDb().hrEmployee.create({
      data: {
        orgId: actor().orgId,
        empNo: input.empNo,
        name: input.name,
        deptId: input.deptId ? BigInt(input.deptId) : null,
        positionId: input.positionId ? BigInt(input.positionId) : null,
        gender: input.gender,
        idCard: input.idCard,
        phone: input.phone,
        hireDate: input.hireDate ? parseDate(input.hireDate) : null,
        qualification: input.qualification,
        status: 'active',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'hr', action: 'create', bizType: 'employee', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updateEmployee(id: bigint, version: number, input: {
  name?: string
  deptId?: string | null
  positionId?: string | null
  status?: string
  leaveDate?: string
  qualification?: string
  phone?: string
}) {
  if (typeof input.deptId === 'string') await assertDepartmentAssignable(input.deptId)
  if (input.status === 'left') {
    const openSchedule = await getDb().careSchedule.count({
      where: { employeeId: id, deleted: false, scheduleDate: { gte: new Date() }, status: 'published' },
    })
    if (openSchedule > 0) throw new ApiError(400, '离职员工不可再排班，请先调整未来排班')
  }
  const result = await getDb().hrEmployee.updateMany({
    where: { id, orgId: actor().orgId, version, deleted: false },
    data: {
      name: input.name,
      deptId: input.deptId === undefined ? undefined : input.deptId ? BigInt(input.deptId) : null,
      positionId: input.positionId === undefined ? undefined : input.positionId ? BigInt(input.positionId) : null,
      status: input.status,
      leaveDate: input.leaveDate ? parseDate(input.leaveDate) : undefined,
      qualification: input.qualification,
      phone: input.phone,
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  await auditLog({ module: 'hr', action: 'edit', bizType: 'employee', bizId: id, summary: '更新员工' })
  return getDb().hrEmployee.findFirst({ where: { id } })
}
