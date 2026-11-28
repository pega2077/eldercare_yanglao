import { BIZ_PREFIX } from '@yanglao/shared'
import { actor, hasPerm } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { parseDate } from '../lib/ids.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { getDb, rethrow, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo, groupIdOf } from './tenant.js'

const org = () => actor().orgId

export async function listElders(query: { page: number; pageSize: number; keyword?: string }) {
  const where = {
    orgId: org(),
    deleted: false,
    ...(query.keyword ? { OR: [{ name: { contains: query.keyword } }, { archiveNo: { contains: query.keyword } }] } : {}),
  }
  const db = getDb()
  const [total, rows] = await Promise.all([
    db.eldElder.count({ where }),
    db.eldElder.findMany({
      where,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      orderBy: { id: 'desc' },
    }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list: rows }
}

export async function createElder(input: {
  name: string
  gender?: string
  birthDate?: string
  idCard?: string
  phone?: string
  address?: string
  allergy?: string
  missingContactReason?: string
  emergencyName?: string
  emergencyPhone?: string
  emergencyRelation?: string
}) {
  await assertOrgWritable()
  if (!input.emergencyName && !input.missingContactReason) throw new ApiError(400, '无紧急联系人时必须填写待补原因')
  const groupId = await groupIdOf(org())
  try {
    const row = await transaction(async (db) => {
      const archiveNo = await allocateNo(db, 'EA', async (head) => {
        const latest = await db.eldElder.findFirst({
          where: { groupId, archiveNo: { startsWith: head } },
          orderBy: { archiveNo: 'desc' },
        })
        return latest?.archiveNo ?? null
      })
      const elder = await db.eldElder.create({
        data: {
          orgId: org(),
          groupId,
          archiveNo,
          name: input.name,
          gender: input.gender,
          birthDate: input.birthDate ? parseDate(input.birthDate) : null,
          idCard: input.idCard || null,
          phone: input.phone,
          address: input.address,
          allergy: input.allergy,
          missingContactReason: input.emergencyName ? null : input.missingContactReason,
          status: 'prospect',
          createdBy: actor().userId,
        },
      })
      if (input.emergencyName) {
        await db.eldContact.create({
          data: {
            orgId: org(),
            elderId: elder.id,
            name: input.emergencyName,
            phone: input.emergencyPhone,
            relation: input.emergencyRelation,
            isEmergency: true,
            createdBy: actor().userId,
          },
        })
      }
      return elder
    })
    await auditLog({ module: 'eld', action: 'create', bizType: 'elder', bizId: row.id, summary: row.archiveNo })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function getElder(id: bigint) {
  const located = await getDb().eldElder.findFirst({ where: { id, deleted: false } })
  if (!located) throw new ApiError(404, '档案不存在')
  if (located.orgId !== org()) throw new ApiError(403, '不能查看其他机构的档案')
  const row = await getDb().eldElder.findFirst({
    where: { id, orgId: org(), deleted: false },
    include: {
      contacts: { where: { deleted: false } },
      medicalRecords: { where: { deleted: false }, orderBy: { recordDate: 'desc' } },
      prescriptions: { where: { deleted: false }, include: { items: true } },
      lifeEvents: { where: { deleted: false }, orderBy: { eventDate: 'desc' } },
      examRecords: { where: { deleted: false }, include: { results: true } },
      dietPlans: { where: { deleted: false } },
      taboos: { where: { deleted: false } },
      careLevel: { select: { id: true, name: true } },
    },
  })
  if (!row) throw new ApiError(404, '档案不存在')
  const fullMedical = hasPerm('eld:medical:view')
  return {
    ...row,
    medicalRecords: fullMedical ? row.medicalRecords : [],
    prescriptions: fullMedical ? row.prescriptions : [],
  }
}

function keptText(value: string | null | undefined, current: string | null): string | null {
  if (value == null) return value === undefined ? current : null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function keptSecret(value: string | null | undefined, current: string | null): string | null {
  if (value === undefined || (value != null && value.includes('*'))) return current
  return keptText(value, current)
}

export async function updateElder(id: bigint, version: number, input: {
  name: string
  gender?: string | null
  birthDate?: string | null
  idCard?: string | null
  nation?: string | null
  maritalStatus?: string | null
  address?: string | null
  phone?: string | null
  photoUrl?: string | null
  careLevelId?: string | null
  allergy?: string | null
  bloodType?: string | null
  missingContactReason?: string | null
  remark?: string | null
}) {
  await assertOrgWritable()
  const current = await getDb().eldElder.findFirst({
    where: { id, orgId: org(), deleted: false },
    include: { contacts: { where: { deleted: false, isEmergency: true } } },
  })
  if (!current) throw new ApiError(404, '档案不存在')
  const name = input.name.trim()
  if (!name) throw new ApiError(400, '请填写姓名')
  const reason = keptText(input.missingContactReason, current.missingContactReason)
  if (current.contacts.length === 0 && !reason) throw new ApiError(400, '无紧急联系人时必须填写待补原因')
  const careLevelId = input.careLevelId === undefined
    ? current.careLevelId
    : input.careLevelId ? BigInt(input.careLevelId) : null
  if (careLevelId) {
    const level = await getDb().careLevel.findFirst({ where: { id: careLevelId, orgId: org(), deleted: false } })
    if (!level) throw new ApiError(400, '护理等级不存在')
  }
  try {
    const result = await getDb().eldElder.updateMany({
      where: { id, orgId: org(), version, deleted: false },
      data: {
        name,
        gender: keptText(input.gender, current.gender),
        birthDate: input.birthDate === undefined ? current.birthDate : input.birthDate ? parseDate(input.birthDate) : null,
        idCard: keptSecret(input.idCard, current.idCard),
        nation: keptText(input.nation, current.nation),
        maritalStatus: keptText(input.maritalStatus, current.maritalStatus),
        address: keptText(input.address, current.address),
        phone: keptSecret(input.phone, current.phone),
        photoUrl: keptText(input.photoUrl, current.photoUrl),
        careLevelId,
        allergy: keptText(input.allergy, current.allergy),
        bloodType: keptText(input.bloodType, current.bloodType),
        missingContactReason: current.contacts.length > 0 ? null : reason,
        remark: keptText(input.remark, current.remark),
        updatedBy: actor().userId,
        version: { increment: 1 },
      },
    })
    if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  } catch (error) {
    if (error instanceof ApiError) throw error
    rethrow(error)
  }
  await auditLog({ module: 'eld', action: 'edit', bizType: 'elder', bizId: id, summary: '更新档案' })
  return getElder(id)
}

export async function revealElder(id: bigint) {
  if (!hasPerm('eld:profile:edit')) throw new ApiError(403, '没有权限')
  const row = await getDb().eldElder.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!row) throw new ApiError(404, '档案不存在')
  await auditLog({ module: 'eld', action: 'reveal', bizType: 'elder', bizId: id, summary: '查看证件号和电话全文' })
  return { id: row.id, idCard: row.idCard, phone: row.phone }
}

export async function saveContact(elderId: bigint, input: { id?: string; name: string; relation?: string; phone?: string; isEmergency?: boolean; isGuardian?: boolean }) {
  const db = getDb()
  if (input.id) {
    const phone = input.phone && !input.phone.includes('*') ? input.phone : undefined
    return db.eldContact.update({
      where: { id: BigInt(input.id) },
      data: {
        name: input.name,
        relation: input.relation,
        ...(phone !== undefined ? { phone } : {}),
        isEmergency: input.isEmergency,
        isGuardian: input.isGuardian,
        updatedBy: actor().userId,
      },
    })
  }
  return db.eldContact.create({
    data: {
      orgId: org(),
      elderId,
      name: input.name,
      relation: input.relation,
      phone: input.phone,
      isEmergency: input.isEmergency ?? false,
      isGuardian: input.isGuardian ?? false,
      createdBy: actor().userId,
    },
  })
}

export async function removeContact(id: bigint) {
  await getDb().eldContact.updateMany({ where: { id, orgId: org() }, data: { deleted: true, updatedBy: actor().userId } })
}

export async function addMedical(elderId: bigint, input: { recordDate: string; hospital?: string; diagnosis: string; content?: string }) {
  const row = await getDb().eldMedicalRecord.create({
    data: {
      orgId: org(),
      elderId,
      recordDate: parseDate(input.recordDate),
      hospital: input.hospital,
      diagnosis: input.diagnosis,
      content: input.content,
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'eld', action: 'create', bizType: 'medical', bizId: row.id, summary: input.diagnosis })
  return row
}

export async function addPrescription(elderId: bigint, input: { rxDate: string; hospital?: string; items: { drugName: string; spec?: string; dosage?: string; frequency?: string; route?: string }[] }) {
  const row = await transaction(async (db) => {
    const rx = await db.eldPrescription.create({
      data: {
        orgId: org(),
        elderId,
        rxNo: await allocateNo(db, 'RX', async (head) => {
          const latest = await db.eldPrescription.findFirst({ where: { orgId: org(), rxNo: { startsWith: head } }, orderBy: { rxNo: 'desc' } })
          return latest?.rxNo ?? null
        }),
        rxDate: parseDate(input.rxDate),
        hospital: input.hospital,
        status: 'active',
        createdBy: actor().userId,
      },
    })
    for (const item of input.items) {
      await db.eldPrescriptionItem.create({ data: { prescriptionId: rx.id, ...item } })
    }
    return rx
  })
  return row
}

export async function stopPrescription(id: bigint) {
  await getDb().eldPrescription.updateMany({ where: { id, orgId: org(), deleted: false }, data: { status: 'stopped', updatedBy: actor().userId } })
}

export async function addLifeEvent(elderId: bigint, input: { eventDate: string; eventType: string; title: string; content?: string }) {
  return getDb().eldLifeEvent.create({
    data: {
      orgId: org(),
      elderId,
      eventDate: parseDate(input.eventDate),
      eventType: input.eventType,
      title: input.title,
      content: input.content,
      recorderId: actor().employeeId,
      createdBy: actor().userId,
    },
  })
}

export async function listExamItems() {
  return getDb().eldExamItem.findMany({ where: { orgId: org(), deleted: false }, orderBy: { code: 'asc' } })
}

export async function createExamItem(input: { code: string; name: string; unit?: string; refRange?: string }) {
  await assertOrgWritable()
  try {
    return await getDb().eldExamItem.create({
      data: { orgId: org(), code: input.code, name: input.name, unit: input.unit, refRange: input.refRange, status: 'enabled', createdBy: actor().userId },
    })
  } catch (error) {
    rethrow(error)
  }
}

export async function updateExamItem(id: bigint, version: number, input: { name?: string; unit?: string; refRange?: string; status?: string }) {
  const result = await getDb().eldExamItem.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { name: input.name, unit: input.unit, refRange: input.refRange, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'eld', action: 'edit', bizType: 'exam-item', bizId: id, summary: '更新体检项目' })
  return getDb().eldExamItem.findFirst({ where: { id } })
}

export async function deleteExamItem(id: bigint) {
  const used = await getDb().eldExamResult.count({ where: { examItemId: id } })
  blocked(used, '已使用项目只能停用')
  const result = await getDb().eldExamItem.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'eld', action: 'delete', bizType: 'exam-item', bizId: id, summary: '删除体检项目' })
}

export async function disableExamItem(id: bigint) {
  const used = await getDb().eldExamResult.count({ where: { examItemId: id } })
  if (used > 0) {
    await getDb().eldExamItem.updateMany({ where: { id, orgId: org() }, data: { status: 'disabled', updatedBy: actor().userId } })
    return
  }
  await getDb().eldExamItem.updateMany({ where: { id, orgId: org() }, data: { status: 'disabled', updatedBy: actor().userId } })
}

export async function addExam(elderId: bigint, input: { examDate: string; hospital?: string; conclusion?: string; results: { examItemId: string; resultValue?: string; abnormal?: boolean }[] }) {
  return transaction(async (db) => {
    const record = await db.eldExamRecord.create({
      data: {
        orgId: org(),
        elderId,
        examDate: parseDate(input.examDate),
        hospital: input.hospital,
        conclusion: input.conclusion,
        createdBy: actor().userId,
      },
    })
    for (const result of input.results) {
      const item = await db.eldExamItem.findFirst({ where: { id: BigInt(result.examItemId), deleted: false } })
      if (!item || item.status !== 'enabled') throw new ApiError(400, '体检项目已停用')
      await db.eldExamResult.create({
        data: { recordId: record.id, examItemId: item.id, resultValue: result.resultValue, abnormal: result.abnormal ?? false },
      })
    }
    return record
  })
}

void BIZ_PREFIX
