import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { getDb, rethrow, transaction } from '../repositories/db.js'
import { auditLog } from './audit.js'
import { assertOrgWritable } from './access.js'

const org = () => actor().orgId

function masterStatus(status: unknown, fallback?: string): string | undefined {
  if (status == null || status === '') return fallback
  if (status !== 'enabled' && status !== 'disabled') throw new ApiError(400, '状态不正确')
  return status
}

function wholeNumber(value: unknown, label: string, min: number): number | undefined {
  if (value == null || value === '') return undefined
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(number) || number < min) throw new ApiError(400, `${label}不正确`)
  return number
}

function decimalText(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (value == null || value === '') return null
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < 0) throw new ApiError(400, '面积不正确')
  return number.toFixed(2)
}

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined) return undefined
  if (value == null) return null
  const text = String(value).trim()
  return text || null
}

export async function listBuildings() {
  return getDb().bedBuilding.findMany({ where: { orgId: org(), deleted: false }, orderBy: { sortNo: 'asc' } })
}

export async function createBuilding(input: { code: string; name: string; sortNo?: unknown; status?: unknown }) {
  await assertOrgWritable()
  try {
    const row = await getDb().bedBuilding.create({
      data: {
        orgId: org(),
        code: input.code,
        name: input.name,
        sortNo: wholeNumber(input.sortNo, '排序', 0) ?? 0,
        status: masterStatus(input.status, 'enabled') ?? 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'bed', action: 'create', bizType: 'building', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function listFloors(buildingId?: string) {
  return getDb().bedFloor.findMany({
    where: { orgId: org(), deleted: false, ...(buildingId ? { buildingId: BigInt(buildingId) } : {}) },
    orderBy: { sortNo: 'asc' },
  })
}

export async function createFloor(input: { buildingId: string; code: string; name: string; sortNo?: unknown; status?: unknown }) {
  await assertOrgWritable()
  try {
    const row = await getDb().bedFloor.create({
      data: {
        orgId: org(),
        buildingId: BigInt(input.buildingId),
        code: input.code,
        name: input.name,
        sortNo: wholeNumber(input.sortNo, '排序', 0) ?? 0,
        status: masterStatus(input.status, 'enabled') ?? 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'bed', action: 'create', bizType: 'floor', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function listRoomTypes() {
  return getDb().bedRoomType.findMany({ where: { orgId: org(), deleted: false }, orderBy: { id: 'asc' } })
}

export async function createRoomType(input: { name: string; bedCount?: unknown; areaSqm?: unknown; remark?: unknown; status?: unknown }) {
  await assertOrgWritable()
  const row = await getDb().bedRoomType.create({
    data: {
      orgId: org(),
      name: input.name,
      bedCount: wholeNumber(input.bedCount, '床位数', 1) ?? 1,
      areaSqm: decimalText(input.areaSqm),
      remark: optionalText(input.remark),
      status: masterStatus(input.status, 'enabled') ?? 'enabled',
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'bed', action: 'create', bizType: 'room-type', bizId: row.id, summary: row.name })
  return row
}

export async function listRooms(floorId?: string) {
  return getDb().bedRoom.findMany({
    where: { orgId: org(), deleted: false, ...(floorId ? { floorId: BigInt(floorId) } : {}) },
    orderBy: { roomNo: 'asc' },
  })
}

export async function createRoom(input: { floorId: string; roomTypeId?: string; roomNo: string; orientation?: unknown; status?: unknown }) {
  await assertOrgWritable()
  try {
    const row = await getDb().bedRoom.create({
      data: {
        orgId: org(),
        floorId: BigInt(input.floorId),
        roomTypeId: input.roomTypeId ? BigInt(input.roomTypeId) : null,
        roomNo: input.roomNo,
        orientation: optionalText(input.orientation),
        status: masterStatus(input.status, 'enabled') ?? 'enabled',
        createdBy: actor().userId,
      },
    })
    await auditLog({ module: 'bed', action: 'create', bizType: 'room', bizId: row.id, summary: row.roomNo })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function listBeds(roomId?: string) {
  return getDb().bedBed.findMany({
    where: { orgId: org(), deleted: false, ...(roomId ? { roomId: BigInt(roomId) } : {}) },
    orderBy: { bedNo: 'asc' },
  })
}

export async function createBed(input: { roomId: string; bedNo: string }) {
  await assertOrgWritable()
  try {
    const row = await getDb().bedBed.create({
      data: { orgId: org(), roomId: BigInt(input.roomId), bedNo: input.bedNo, status: 'vacant', createdBy: actor().userId },
    })
    await getDb().bedStatusLog.create({
      data: { orgId: org(), bedId: row.id, fromStatus: null, toStatus: 'vacant', reason: '建床', operatorId: actor().userId },
    })
    await auditLog({ module: 'bed', action: 'create', bizType: 'bed', bizId: row.id, summary: row.bedNo })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updateBuilding(id: bigint, version: number, input: { name?: string; sortNo?: unknown; status?: unknown }) {
  const result = await getDb().bedBuilding.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      name: input.name,
      sortNo: wholeNumber(input.sortNo, '排序', 0),
      status: masterStatus(input.status),
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'bed', action: 'edit', bizType: 'building', bizId: id, summary: '更新楼栋' })
  return getDb().bedBuilding.findFirst({ where: { id } })
}

export async function deleteBuilding(id: bigint) {
  const used = await getDb().bedFloor.count({ where: { buildingId: id, deleted: false } })
  blocked(used, '已有楼层的楼栋不可删除')
  const result = await getDb().bedBuilding.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'bed', action: 'delete', bizType: 'building', bizId: id, summary: '删除楼栋' })
}

export async function updateFloor(id: bigint, version: number, input: { name?: string; sortNo?: unknown; status?: unknown }) {
  const result = await getDb().bedFloor.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      name: input.name,
      sortNo: wholeNumber(input.sortNo, '排序', 0),
      status: masterStatus(input.status),
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'bed', action: 'edit', bizType: 'floor', bizId: id, summary: '更新楼层' })
  return getDb().bedFloor.findFirst({ where: { id } })
}

export async function deleteFloor(id: bigint) {
  const used = await getDb().bedRoom.count({ where: { floorId: id, deleted: false } })
  blocked(used, '已有房间的楼层不可删除')
  const result = await getDb().bedFloor.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'bed', action: 'delete', bizType: 'floor', bizId: id, summary: '删除楼层' })
}

export async function updateRoomType(id: bigint, version: number, input: { name?: string; bedCount?: unknown; areaSqm?: unknown; remark?: unknown; status?: unknown }) {
  const result = await getDb().bedRoomType.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      name: input.name,
      bedCount: wholeNumber(input.bedCount, '床位数', 1),
      areaSqm: decimalText(input.areaSqm),
      remark: optionalText(input.remark),
      status: masterStatus(input.status),
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'bed', action: 'edit', bizType: 'room-type', bizId: id, summary: '更新房型' })
  return getDb().bedRoomType.findFirst({ where: { id } })
}

export async function deleteRoomType(id: bigint) {
  const db = getDb()
  const [rooms, reservations, standards] = await Promise.all([
    db.bedRoom.count({ where: { roomTypeId: id, deleted: false } }),
    db.chkReservation.count({ where: { intentRoomTypeId: id, deleted: false } }),
    db.feeStandard.count({ where: { roomTypeId: id, deleted: false } }),
  ])
  blocked(rooms + reservations + standards, '房型已被使用，只能停用')
  const result = await db.bedRoomType.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'bed', action: 'delete', bizType: 'room-type', bizId: id, summary: '删除房型' })
}

export async function updateRoom(id: bigint, version: number, input: { roomTypeId?: string | null; orientation?: unknown; status?: unknown }) {
  const result = await getDb().bedRoom.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: {
      roomTypeId: input.roomTypeId ? BigInt(input.roomTypeId) : input.roomTypeId === null || input.roomTypeId === '' ? null : undefined,
      orientation: optionalText(input.orientation),
      status: masterStatus(input.status),
      updatedBy: actor().userId,
      version: { increment: 1 },
    },
  })
  changed(result.count)
  await auditLog({ module: 'bed', action: 'edit', bizType: 'room', bizId: id, summary: '更新房间' })
  return getDb().bedRoom.findFirst({ where: { id } })
}

export async function deleteRoom(id: bigint) {
  const used = await getDb().bedBed.count({ where: { roomId: id, deleted: false } })
  blocked(used, '已有床位的房间不可删除')
  const result = await getDb().bedRoom.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'bed', action: 'delete', bizType: 'room', bizId: id, summary: '删除房间' })
}

export async function deleteBed(id: bigint) {
  const db = getDb()
  const bed = await db.bedBed.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!bed) throw new ApiError(404, '床位不存在')
  if (bed.status !== 'vacant') throw new ApiError(400, '床位已被使用，不能删除')
  const [admissions, holds, changesFrom, changesTo, tasks, orders, events] = await Promise.all([
    db.chkAdmission.count({ where: { bedId: id, deleted: false } }),
    db.chkBedHold.count({ where: { bedId: id, deleted: false } }),
    db.chkBedChange.count({ where: { fromBedId: id, deleted: false } }),
    db.chkBedChange.count({ where: { toBedId: id, deleted: false } }),
    db.careTask.count({ where: { bedId: id, deleted: false } }),
    db.dietMealOrder.count({ where: { bedId: id, deleted: false } }),
    db.aeEvent.count({ where: { bedId: id, deleted: false } }),
  ])
  blocked(admissions + holds + changesFrom + changesTo + tasks + orders + events, '床位已被使用，不能删除')
  const result = await db.bedBed.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'bed', action: 'delete', bizType: 'bed', bizId: id, summary: '删除床位' })
}

export async function changeBedStatus(id: bigint, input: { version: number; status: string; reason?: string }) {
  const bed = await getDb().bedBed.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!bed) throw new ApiError(404, '床位不存在')
  if (input.status === 'disabled') {
    requireReason(input.reason, '停用床位必须填写原因')
    if (bed.status === 'occupied') throw new ApiError(400, '占用中的床位不能停用')
  }
  if (input.status === 'vacant' && bed.status !== 'to_clean' && bed.status !== 'disabled' && bed.status !== 'reserved') {
    throw new ApiError(400, '当前状态不能直接改为空闲')
  }
  await transaction(async (db) => {
    const result = await db.bedBed.updateMany({
      where: { id, version: input.version, deleted: false },
      data: {
        status: input.status,
        disableReason: input.status === 'disabled' ? input.reason : null,
        elderId: input.status === 'occupied' ? bed.elderId : null,
        updatedBy: actor().userId,
        version: { increment: 1 },
      },
    })
    if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
    await db.bedStatusLog.create({
      data: {
        orgId: org(),
        bedId: id,
        fromStatus: bed.status,
        toStatus: input.status,
        reason: input.reason,
        operatorId: actor().userId,
      },
    })
  })
  await auditLog({ module: 'bed', action: 'status', bizType: 'bed', bizId: id, summary: input.status, reason: input.reason })
  return getDb().bedBed.findFirst({ where: { id } })
}

export async function cleanBed(id: bigint, version: number) {
  const bed = await getDb().bedBed.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!bed) throw new ApiError(404, '床位不存在')
  if (bed.status !== 'to_clean') throw new ApiError(409, '床位已不是待清洁')
  await transaction(async (db) => {
    const result = await db.bedBed.updateMany({
      where: { id, version, status: 'to_clean', deleted: false },
      data: { status: 'vacant', elderId: null, updatedBy: actor().userId, version: { increment: 1 } },
    })
    if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
    await db.bedStatusLog.create({
      data: { orgId: org(), bedId: id, fromStatus: 'to_clean', toStatus: 'vacant', reason: '清洁完成', operatorId: actor().userId },
    })
  })
  await auditLog({ module: 'bed', action: 'clean', bizType: 'bed', bizId: id, summary: '清洁完成' })
  return getDb().bedBed.findFirst({ where: { id } })
}

export async function bedBoard() {
  const rows = await getDb().vBedBoard.findMany({ where: { orgId: org() }, orderBy: [{ floorId: 'asc' }, { roomNo: 'asc' }, { bedNo: 'asc' }] })
  const beds = rows.length === 0 ? [] : await getDb().bedBed.findMany({ where: { id: { in: rows.map((row) => row.bedId) } }, select: { id: true, version: true } })
  const versions = new Map(beds.map((bed) => [bed.id.toString(), bed.version]))
  return rows.map((row) => ({ ...row, version: versions.get(row.bedId.toString()) ?? 0 }))
}
