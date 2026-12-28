import { ATTACHMENT_BIZ_TYPES } from '@yanglao/shared'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { env } from '../config/env.js'
import { ApiError } from '../lib/errors.js'
import { ok } from '../lib/http.js'
import { toId } from '../lib/ids.js'
import { asyncHandler, requireAuth, requireOrg, requirePermission, validate } from '../middlewares/common.js'
import { actor } from '../lib/context.js'
import { getDb } from '../repositories/db.js'
import * as attachment from '../services/attachment.js'
import * as auth from '../services/auth.js'
import * as org from '../services/org.js'
import * as sys from '../services/sys.js'
import * as hr from '../services/hr.js'
import * as bed from '../services/bed.js'
import * as elder from '../services/elder.js'
import * as rcp from '../services/rcp.js'
import * as chk from '../services/chk.js'
import * as fee from '../services/fee.js'
import * as care from '../services/care.js'
import * as staff from '../services/staff.js'
import * as med from '../services/med.js'
import * as diet from '../services/diet.js'
import * as ae from '../services/ae.js'
import * as rpt from '../services/rpt.js'
import { pageQuery } from '../validators/common.js'

const upload = multer({ dest: env.UPLOAD_DIR, limits: { fileSize: 20 * 1024 * 1024 } })
const page = z.object({ query: pageQuery })
const idBody = z.object({ params: z.object({ id: z.string().regex(/^\d+$/) }), body: z.record(z.unknown()) })
const clearable = (max: number) => z.string().trim().max(max).nullish().transform((value) => {
  if (value == null) return value
  return value.length > 0 ? value : null
})
const elderUpdate = z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, '编号不正确') }),
  body: z.object({
    version: z.coerce.number().int(),
    name: z.string().trim().min(1, '请填写姓名').max(50),
    gender: clearable(16),
    birthDate: clearable(10),
    idCard: clearable(32),
    nation: clearable(32),
    maritalStatus: clearable(16),
    address: clearable(200),
    phone: clearable(30),
    photoUrl: clearable(500),
    careLevelId: z.union([
      z.string().regex(/^\d+$/, '护理等级不正确'),
      z.literal('').transform(() => null),
      z.null(),
    ]).optional(),
    allergy: clearable(500),
    bloodType: clearable(8),
    missingContactReason: clearable(200),
    remark: clearable(500),
  }),
})

export const api = Router()

api.post('/auth/login', validate(z.object({ body: z.object({ username: z.string().min(1), password: z.string().min(1) }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { body: { username: string; password: string } }
  ok(res, await auth.login(input.body.username, input.body.password))
}))

api.post('/auth/refresh', validate(z.object({ body: z.object({ refreshToken: z.string().min(1) }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { body: { refreshToken: string } }
  ok(res, await auth.refresh(input.body.refreshToken))
}))

api.post('/auth/logout', requireAuth, asyncHandler(async (req, res) => {
  const body = req.body as { refreshToken?: string }
  auth.logout(req.header('authorization'), body.refreshToken)
  ok(res, true)
}))

api.get('/auth/me', requireAuth, asyncHandler(async (req, res) => {
  const orgHeader = req.header('x-org-id')
  ok(res, await auth.me(res.locals.userId as bigint, orgHeader && /^\d+$/.test(orgHeader) ? BigInt(orgHeader) : null))
}))

const guarded = Router()
guarded.use(requireAuth, requireOrg)
api.use(guarded)

guarded.get('/orgs', requirePermission('org:institution:view'), asyncHandler(async (_req, res) => ok(res, await org.listOrgs())))
guarded.post('/orgs', requirePermission('org:institution:edit'), validate(z.object({ body: z.object({ parentId: z.string().optional(), orgType: z.string(), code: z.string(), name: z.string(), shortName: z.string().optional(), contactName: z.string().optional(), phone: z.string().optional(), address: z.string().optional(), sortNo: z.number().optional() }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { body: Parameters<typeof org.createOrg>[0] }
  ok(res, await org.createOrg(input.body))
}))
guarded.patch('/orgs/:id', requirePermission('org:institution:edit'), validate(idBody), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { params: { id: string }; body: { version: number } }
  ok(res, await org.updateOrg(toId(input.params.id), Number(input.body.version), input.body))
}))

guarded.get('/sys/users', requirePermission('sys:user:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; keyword?: string } }
  ok(res, await sys.listUsers(input.query))
}))
guarded.post('/sys/users', requirePermission('sys:user:create'), asyncHandler(async (req, res) => ok(res, await sys.createUser(req.body))))
guarded.patch('/sys/users/:id', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => ok(res, await sys.updateUser(toId(req.params.id), req.body))))
guarded.post('/sys/users/:id/reset-password', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => {
  await sys.resetPassword(toId(req.params.id), String(req.body.password ?? ''))
  ok(res, true)
}))
guarded.get('/sys/roles', requirePermission('sys:role:view'), asyncHandler(async (_req, res) => ok(res, await sys.listRoles())))
guarded.post('/sys/roles', requirePermission('sys:role:create'), asyncHandler(async (req, res) => ok(res, await sys.createRole(req.body))))
guarded.post('/sys/roles/:id/copy', requirePermission('sys:role:create'), validate(z.object({
  params: z.object({ id: z.string().regex(/^\d+$/) }),
  body: z.object({
    code: z.string().trim().min(1, '请填写编码').max(64),
    name: z.string().trim().min(1, '请填写名称').max(50),
  }),
})), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { params: { id: string }; body: { code: string; name: string } }
  ok(res, await sys.copyRole(toId(input.params.id), input.body))
}))
guarded.patch('/sys/roles/:id', requirePermission('sys:role:edit'), asyncHandler(async (req, res) => ok(res, await sys.updateRole(toId(req.params.id), Number(req.body.version), req.body))))
guarded.put('/sys/roles/:id/permissions', requirePermission('sys:role:edit'), asyncHandler(async (req, res) => {
  await sys.setRolePermissions(toId(req.params.id), req.body.permissionIds ?? [])
  ok(res, true)
}))
guarded.get('/sys/permissions', requirePermission('sys:permission:view'), asyncHandler(async (_req, res) => ok(res, await sys.listPermissions())))
guarded.post('/sys/exports', validate(z.object({ body: z.object({ module: z.string().min(1), reason: z.string().trim().min(1, '请填写原因'), code: z.string().min(1) }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { body: { module: string; reason: string; code: string } }
  ok(res, await sys.exportList(input.body))
}))
guarded.get('/sys/logs', requirePermission('sys:log:view'), validate(z.object({ query: pageQuery.extend({ module: z.string().optional(), from: z.string().optional(), to: z.string().optional() }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; module?: string; from?: string; to?: string } }
  ok(res, await sys.listLogs(input.query))
}))
guarded.get('/sys/dicts/types', requirePermission('sys:user:edit'), asyncHandler(async (_req, res) => ok(res, await sys.listDictTypes())))
guarded.post('/sys/dicts/types', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => ok(res, await sys.createDictType(req.body))))
guarded.patch('/sys/dicts/types/:id', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => ok(res, await sys.updateDictType(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/sys/dicts/types/:id', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => {
  await sys.deleteDictType(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/sys/dicts/items', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => ok(res, await sys.createDictItem(req.body))))
guarded.patch('/sys/dicts/items/:id', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => ok(res, await sys.updateDictItem(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/sys/dicts/items/:id', requirePermission('sys:user:edit'), asyncHandler(async (req, res) => {
  await sys.deleteDictItem(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/sys/dicts/items', requirePermission('sys:user:edit'), asyncHandler(async (_req, res) => ok(res, await sys.listDictTypes())))

guarded.get('/sys/attachments', validate(z.object({
  query: pageQuery.extend({
    bizType: z.string().optional(),
    bizId: z.string().regex(/^\d+$/, '业务编号不正确').optional(),
  }).refine((query) => !query.bizId || Boolean(query.bizType), { message: '请同时指定业务类型', path: ['bizType'] }),
})), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; keyword?: string; bizType?: string; bizId?: string } }
  ok(res, await attachment.listAttachments(input.query))
}))
guarded.post('/sys/attachments', upload.single('file'), validate(z.object({
  body: z.object({
    bizType: z.enum(ATTACHMENT_BIZ_TYPES),
    bizId: z.string().regex(/^\d+$/, '业务编号不正确'),
  }),
})), asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, '请选择文件')
  const input = res.locals.input as { body: { bizType: string; bizId: string } }
  ok(res, await attachment.createAttachment(req.file, input.body))
}))
guarded.delete('/sys/attachments/:id', validate(z.object({
  params: z.object({ id: z.string().regex(/^\d+$/, '编号不正确') }),
  body: z.object({ version: z.coerce.number().int() }),
})), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { params: { id: string }; body: { version: number } }
  ok(res, await attachment.deleteAttachment(toId(input.params.id), input.body.version))
}))

guarded.get('/hr/departments', requirePermission('hr:department:view'), asyncHandler(async (_req, res) => ok(res, await hr.listDepartments())))
guarded.post('/hr/departments', requirePermission('hr:department:edit'), asyncHandler(async (req, res) => ok(res, await hr.createDepartment(req.body))))
guarded.patch('/hr/departments/:id', requirePermission('hr:department:edit'), asyncHandler(async (req, res) => ok(res, await hr.updateDepartment(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/hr/departments/:id', requirePermission('hr:department:edit'), asyncHandler(async (req, res) => {
  await hr.deleteDepartment(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/hr/positions', requirePermission('hr:position:view'), asyncHandler(async (_req, res) => ok(res, await hr.listPositions())))
guarded.post('/hr/positions', requirePermission('hr:position:edit'), asyncHandler(async (req, res) => ok(res, await hr.createPosition(req.body))))
guarded.patch('/hr/positions/:id', requirePermission('hr:position:edit'), asyncHandler(async (req, res) => ok(res, await hr.updatePosition(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/hr/positions/:id', requirePermission('hr:position:edit'), asyncHandler(async (req, res) => {
  await hr.deletePosition(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/hr/employees', requirePermission('hr:employee:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; keyword?: string } }
  ok(res, await hr.listEmployees(input.query))
}))
guarded.post('/hr/employees', requirePermission('hr:employee:create'), asyncHandler(async (req, res) => ok(res, await hr.createEmployee(req.body))))
guarded.patch('/hr/employees/:id', requirePermission('hr:employee:edit'), asyncHandler(async (req, res) => ok(res, await hr.updateEmployee(toId(req.params.id), Number(req.body.version), req.body))))

guarded.get('/bed/buildings', requirePermission('bed:setting:view'), asyncHandler(async (_req, res) => ok(res, await bed.listBuildings())))
guarded.post('/bed/buildings', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.createBuilding(req.body))))
guarded.patch('/bed/buildings/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.updateBuilding(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/bed/buildings/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => {
  await bed.deleteBuilding(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/bed/floors', requirePermission('bed:setting:view'), asyncHandler(async (req, res) => ok(res, await bed.listFloors(typeof req.query.buildingId === 'string' ? req.query.buildingId : undefined))))
guarded.post('/bed/floors', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.createFloor(req.body))))
guarded.patch('/bed/floors/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.updateFloor(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/bed/floors/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => {
  await bed.deleteFloor(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/bed/room-types', requirePermission('bed:setting:view'), asyncHandler(async (_req, res) => ok(res, await bed.listRoomTypes())))
guarded.post('/bed/room-types', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.createRoomType(req.body))))
guarded.patch('/bed/room-types/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.updateRoomType(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/bed/room-types/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => {
  await bed.deleteRoomType(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/bed/rooms', requirePermission('bed:setting:view'), asyncHandler(async (req, res) => ok(res, await bed.listRooms(typeof req.query.floorId === 'string' ? req.query.floorId : undefined))))
guarded.post('/bed/rooms', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.createRoom(req.body))))
guarded.patch('/bed/rooms/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.updateRoom(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/bed/rooms/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => {
  await bed.deleteRoom(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/bed/beds', requirePermission('bed:setting:view'), asyncHandler(async (req, res) => ok(res, await bed.listBeds(typeof req.query.roomId === 'string' ? req.query.roomId : undefined))))
guarded.post('/bed/beds', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => ok(res, await bed.createBed(req.body))))
guarded.delete('/bed/beds/:id', requirePermission('bed:setting:edit'), asyncHandler(async (req, res) => {
  await bed.deleteBed(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/bed/beds/:id/status', requirePermission('bed:status:change'), asyncHandler(async (req, res) => ok(res, await bed.changeBedStatus(toId(req.params.id), req.body))))
guarded.post('/bed/beds/:id/clean', requirePermission('bed:clean:complete'), asyncHandler(async (req, res) => ok(res, await bed.cleanBed(toId(req.params.id), Number(req.body.version)))))
guarded.get('/bed/board', requirePermission('bed:board:view'), asyncHandler(async (_req, res) => ok(res, await bed.bedBoard())))

guarded.get('/elders', requirePermission('eld:profile:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; keyword?: string } }
  ok(res, await elder.listElders(input.query))
}))
guarded.post('/elders', requirePermission('eld:profile:create'), asyncHandler(async (req, res) => ok(res, await elder.createElder(req.body))))
guarded.get('/elders/:id', requirePermission('eld:profile:view'), asyncHandler(async (req, res) => ok(res, await elder.getElder(toId(req.params.id)))))
guarded.patch('/elders/:id', requirePermission('eld:profile:edit'), validate(elderUpdate), asyncHandler(async (_req, res) => {
  const input = res.locals.input as z.infer<typeof elderUpdate>
  ok(res, await elder.updateElder(toId(input.params.id), input.body.version, input.body))
}))
guarded.get('/elders/:id/sensitive', requirePermission('eld:profile:edit'), asyncHandler(async (req, res) => ok(res, await elder.revealElder(toId(req.params.id)))))
guarded.post('/elders/:id/contacts', requirePermission('eld:profile:edit'), asyncHandler(async (req, res) => ok(res, await elder.saveContact(toId(req.params.id), req.body))))
guarded.patch('/elders/:id/contacts', requirePermission('eld:profile:edit'), asyncHandler(async (req, res) => ok(res, await elder.saveContact(toId(req.params.id), req.body))))
guarded.delete('/elders/:elderId/contacts/:id', requirePermission('eld:profile:edit'), asyncHandler(async (req, res) => {
  await elder.removeContact(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/elders/:id/medical-records', requirePermission('eld:medical:edit'), asyncHandler(async (req, res) => ok(res, await elder.addMedical(toId(req.params.id), req.body))))
guarded.post('/elders/:id/prescriptions', requirePermission('eld:medical:edit'), asyncHandler(async (req, res) => ok(res, await elder.addPrescription(toId(req.params.id), req.body))))
guarded.post('/elders/:elderId/prescriptions/:id/stop', requirePermission('eld:medical:edit'), asyncHandler(async (req, res) => {
  await elder.stopPrescription(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/elders/:id/life-events', requirePermission('eld:profile:edit'), asyncHandler(async (req, res) => ok(res, await elder.addLifeEvent(toId(req.params.id), req.body))))
guarded.get('/eld/exam-items', requirePermission('eld:exam:view'), asyncHandler(async (_req, res) => ok(res, await elder.listExamItems())))
guarded.post('/eld/exam-items', requirePermission('eld:exam:edit'), asyncHandler(async (req, res) => ok(res, await elder.createExamItem(req.body))))
guarded.patch('/eld/exam-items/:id', requirePermission('eld:exam:edit'), asyncHandler(async (req, res) => ok(res, await elder.updateExamItem(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/eld/exam-items/:id', requirePermission('eld:exam:edit'), asyncHandler(async (req, res) => {
  await elder.deleteExamItem(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/eld/exam-items/:id/disable', requirePermission('eld:exam:edit'), asyncHandler(async (req, res) => {
  await elder.disableExamItem(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/elders/:id/exams', requirePermission('eld:exam:edit'), asyncHandler(async (req, res) => ok(res, await elder.addExam(toId(req.params.id), req.body))))

guarded.get('/rcp/consultations', requirePermission('rcp:consult:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number } }
  ok(res, await rcp.listConsults(input.query))
}))
guarded.post('/rcp/consultations', requirePermission('rcp:consult:create'), asyncHandler(async (req, res) => ok(res, await rcp.createConsult(req.body))))
guarded.patch('/rcp/consultations/:id', requirePermission('rcp:consult:edit'), asyncHandler(async (req, res) => {
  await rcp.updateConsult(toId(req.params.id), Number(req.body.version), req.body)
  ok(res, true)
}))
guarded.post('/rcp/consultations/:id/to-reservation', requirePermission('rcp:consult:edit'), asyncHandler(async (req, res) => {
  const row = await getDb().rcpConsultation.findFirst({ where: { id: toId(req.params.id), orgId: actor().orgId, deleted: false } })
  ok(res, await chk.createReservation({ consultId: req.params.id, elderId: row?.elderId?.toString(), elderName: row?.elderName ?? undefined, phone: row?.phone ?? undefined }))
}))
guarded.get('/rcp/visits', requirePermission('rcp:visit:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number } }
  ok(res, await rcp.listVisits(input.query))
}))
guarded.post('/rcp/visits', requirePermission('rcp:visit:create'), asyncHandler(async (req, res) => ok(res, await rcp.createVisit(req.body))))
guarded.patch('/rcp/visits/:id', requirePermission('rcp:visit:edit'), asyncHandler(async (req, res) => {
  await rcp.updateVisit(toId(req.params.id), Number(req.body.version), req.body)
  ok(res, true)
}))
guarded.get('/rcp/appointments', requirePermission('rcp:appt:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number } }
  ok(res, await rcp.listAppointments(input.query))
}))
guarded.post('/rcp/appointments', requirePermission('rcp:appt:create'), asyncHandler(async (req, res) => ok(res, await rcp.createAppointment(req.body))))
guarded.patch('/rcp/appointments/:id', requirePermission('rcp:appt:edit'), asyncHandler(async (req, res) => {
  await rcp.updateAppointment(toId(req.params.id), Number(req.body.version), req.body)
  ok(res, true)
}))
guarded.post('/rcp/appointments/:id/arrive', requirePermission('rcp:appt:edit'), asyncHandler(async (req, res) => ok(res, await rcp.arriveAppointment(toId(req.params.id)))))

guarded.get('/chk/reservations', requirePermission('chk:reservation:view'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number } }
  ok(res, await chk.listReservations(input.query))
}))
guarded.post('/chk/reservations', requirePermission('chk:reservation:create'), asyncHandler(async (req, res) => ok(res, await chk.createReservation(req.body))))
guarded.patch('/chk/reservations/:id', requirePermission('chk:reservation:edit'), asyncHandler(async (req, res) => {
  await chk.updateReservation(toId(req.params.id), Number(req.body.version), req.body)
  ok(res, true)
}))
guarded.post('/chk/reservations/:id/cancel', requirePermission('chk:reservation:edit'), asyncHandler(async (req, res) => {
  await chk.cancelReservation(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/chk/scales', requirePermission('chk:assess:view'), asyncHandler(async (_req, res) => ok(res, await chk.listScales())))
guarded.post('/chk/scales', requirePermission('chk:assess:edit'), asyncHandler(async (req, res) => ok(res, await chk.saveScale(req.body))))
guarded.delete('/chk/scales/:id', requirePermission('chk:assess:edit'), asyncHandler(async (req, res) => {
  await chk.deleteScale(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/chk/assessments', requirePermission('chk:assess:view'), asyncHandler(async (_req, res) => ok(res, await chk.listAssessments())))
guarded.post('/chk/assessments', requirePermission('chk:assess:create'), asyncHandler(async (req, res) => ok(res, await chk.createAssessment(req.body))))
guarded.post('/chk/assessments/:id/confirm', requirePermission('chk:assess:edit'), asyncHandler(async (req, res) => {
  await chk.confirmAssessment(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/chk/queue', requirePermission('chk:queue:edit'), asyncHandler(async (_req, res) => ok(res, await chk.listQueue())))
guarded.post('/chk/queue', requirePermission('chk:queue:edit'), asyncHandler(async (req, res) => ok(res, await chk.enqueue(toId(String(req.body.reservationId))))))
guarded.patch('/chk/queue/:id', requirePermission('chk:queue:edit'), asyncHandler(async (req, res) => {
  await chk.patchQueue(toId(req.params.id), Number(req.body.version), req.body)
  ok(res, true)
}))
guarded.post('/chk/holds', requirePermission('chk:hold:create'), asyncHandler(async (req, res) => ok(res, await chk.holdBed(req.body))))
guarded.get('/chk/admissions', requirePermission('chk:admit:create'), validate(page), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; status?: string } }
  ok(res, await chk.listAdmissions(input.query))
}))
guarded.post('/chk/admissions', requirePermission('chk:admit:create'), asyncHandler(async (req, res) => ok(res, await chk.admit(req.body))))
guarded.post('/chk/admissions/:id/bed-change', requirePermission('chk:admit:create'), asyncHandler(async (req, res) => ok(res, await chk.changeBed(toId(req.params.id), req.body))))
guarded.post('/chk/admissions/:id/discharge', requirePermission('chk:discharge:create'), asyncHandler(async (req, res) => ok(res, await chk.discharge(toId(req.params.id), req.body))))

guarded.get('/fee/items', requirePermission('fee:item:view'), asyncHandler(async (_req, res) => ok(res, await fee.listItems())))
guarded.post('/fee/items', requirePermission('fee:item:edit'), asyncHandler(async (req, res) => ok(res, await fee.createItem(req.body))))
guarded.patch('/fee/items/:id', requirePermission('fee:item:edit'), asyncHandler(async (req, res) => ok(res, await fee.updateItem(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/fee/items/:id', requirePermission('fee:item:edit'), asyncHandler(async (req, res) => {
  await fee.deleteItem(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/fee/standards', requirePermission('fee:item:view'), asyncHandler(async (req, res) => ok(res, await fee.listStandards(typeof req.query.feeItemId === 'string' ? req.query.feeItemId : undefined))))
guarded.post('/fee/standards', requirePermission('fee:item:edit'), asyncHandler(async (req, res) => ok(res, await fee.createStandard(req.body))))
guarded.get('/fee/deposits', requirePermission('fee:deposit:view'), asyncHandler(async (_req, res) => ok(res, await fee.listDeposits())))
guarded.post('/fee/deposits/:id/collect', requirePermission('fee:deposit:create'), asyncHandler(async (req, res) => ok(res, await fee.collectDeposit(toId(req.params.id), String(req.body.amount)))))
guarded.post('/fee/deposits/:id/deduct', requirePermission('fee:deposit:edit'), asyncHandler(async (req, res) => ok(res, await fee.deductDeposit(toId(req.params.id), String(req.body.amount), req.body.reason))))
guarded.post('/fee/deposits/:id/refund', requirePermission('fee:deposit:edit'), asyncHandler(async (req, res) => ok(res, await fee.refundDeposit(toId(req.params.id), String(req.body.amount), req.body.reason))))
guarded.get('/fee/accounts/:admissionId', requirePermission('fee:bill:view'), asyncHandler(async (req, res) => ok(res, await fee.accountOf(toId(req.params.admissionId)))))
guarded.post('/fee/bills/generate', requirePermission('fee:bill:create'), asyncHandler(async (req, res) => ok(res, await fee.generateBills(req.body.period))))
guarded.get('/fee/bills', requirePermission('fee:bill:view'), validate(z.object({ query: pageQuery.extend({ status: z.string().optional(), period: z.string().optional() }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; status?: string; period?: string } }
  ok(res, await fee.listBills(input.query))
}))
guarded.post('/fee/bills/:id/issue', requirePermission('fee:bill:edit'), asyncHandler(async (req, res) => {
  await fee.issueBill(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/fee/bills/:id/void', requirePermission('fee:bill:edit'), asyncHandler(async (req, res) => {
  await fee.voidBill(toId(req.params.id), String(req.body.reason ?? ''))
  ok(res, true)
}))
guarded.post('/fee/bills/:id/adjustments', requirePermission('fee:bill:edit'), asyncHandler(async (req, res) => {
  await fee.adjustBill(toId(req.params.id), req.body)
  ok(res, true)
}))
guarded.post('/fee/payments', requirePermission('fee:payment:create'), asyncHandler(async (req, res) => ok(res, await fee.pay(req.body))))
guarded.post('/fee/refunds', requirePermission('fee:payment:create'), asyncHandler(async (req, res) => ok(res, await fee.refundPayment(req.body))))
guarded.post('/fee/notices', requirePermission('fee:notice:send'), asyncHandler(async (req, res) => ok(res, await fee.sendNotice(req.body))))
guarded.post('/fee/settlements', requirePermission('fee:settle:create'), asyncHandler(async (req, res) => ok(res, await fee.settle(req.body))))

guarded.get('/care/levels', requirePermission('care:plan:edit'), asyncHandler(async (_req, res) => ok(res, await care.listLevels())))
guarded.post('/care/levels', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.saveLevel(req.body))))
guarded.patch('/care/levels/:id', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.updateLevel(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/care/levels/:id', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => {
  await care.deleteLevel(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/care/items/options', requirePermission('care:service:create'), asyncHandler(async (_req, res) => ok(res, await care.listItemOptions())))
guarded.get('/care/items', requirePermission('care:plan:edit'), asyncHandler(async (_req, res) => ok(res, await care.listItems())))
guarded.post('/care/items', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.saveItem(req.body))))
guarded.patch('/care/items/:id', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.updateItem(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/care/items/:id', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => {
  await care.deleteItem(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/care/shifts', requirePermission('care:schedule:view'), asyncHandler(async (_req, res) => ok(res, await care.listShifts())))
guarded.post('/care/shifts', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => ok(res, await care.saveShift(req.body))))
guarded.patch('/care/shifts/:id', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => ok(res, await care.updateShift(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/care/shifts/:id', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => {
  await care.deleteShift(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/care/schedules', requirePermission('care:schedule:view'), asyncHandler(async (req, res) => ok(res, await care.listSchedules(typeof req.query.date === 'string' ? req.query.date : undefined))))
guarded.post('/care/schedules', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => ok(res, await care.createSchedule(req.body))))
guarded.post('/care/schedules/:id/substitute', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => {
  await care.substitute(toId(req.params.id), req.body)
  ok(res, true)
}))
guarded.get('/care/assignments', requirePermission('care:schedule:edit'), asyncHandler(async (_req, res) => ok(res, await care.listAssignments())))
guarded.post('/care/assignments', requirePermission('care:schedule:edit'), asyncHandler(async (req, res) => ok(res, await care.createAssignment(req.body))))
guarded.get('/care/plans', requirePermission('care:plan:view'), asyncHandler(async (req, res) => ok(res, await care.listPlans(typeof req.query.admissionId === 'string' ? req.query.admissionId : undefined))))
guarded.post('/care/plans', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.savePlan(req.body))))
guarded.post('/care/plans/:id/publish', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => {
  await care.publishPlan(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/care/tasks', asyncHandler(async (req, res) => {
  if (!actor().permissions.has('care:task:execute') && !actor().permissions.has('care:plan:view')) {
    res.status(403).json({ code: 403, message: '没有权限', data: null })
    return
  }
  const scope = req.query.scope === 'team' || req.query.scope === 'mine' ? req.query.scope : undefined
  ok(res, await care.listTasks({
    date: typeof req.query.date === 'string' ? req.query.date : undefined,
    floorId: typeof req.query.floorId === 'string' ? req.query.floorId : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    scope,
  }))
}))
guarded.post('/care/tasks/:id/complete', requirePermission('care:task:execute'), asyncHandler(async (req, res) => ok(res, await care.completeTask(toId(req.params.id), req.body))))
guarded.post('/care/tasks/:id/skip', requirePermission('care:task:execute'), asyncHandler(async (req, res) => {
  await care.skipTask(toId(req.params.id), String(req.body.reason ?? ''))
  ok(res, true)
}))
guarded.post('/care/records/:id/correct', requirePermission('care:plan:edit'), asyncHandler(async (req, res) => ok(res, await care.correctRecord(toId(req.params.id), req.body))))
guarded.get('/care/leaves', requirePermission('care:leave:view'), asyncHandler(async (_req, res) => ok(res, await care.listLeaves())))
guarded.post('/care/leaves', requirePermission('care:leave:create'), asyncHandler(async (req, res) => ok(res, await care.createLeave(req.body))))
guarded.post('/care/leaves/:id/return', requirePermission('care:leave:edit'), asyncHandler(async (req, res) => {
  const body = req.body as { actualReturnAt?: string }
  await care.returnLeave(toId(req.params.id), body ?? {})
  ok(res, true)
}))
guarded.post('/care/changes', requirePermission('care:change:approve'), asyncHandler(async (req, res) => ok(res, await care.approveChange(req.body))))
guarded.post('/care/service-records', requirePermission('care:service:create'), asyncHandler(async (req, res) => ok(res, await care.createServiceRecord(req.body))))
guarded.get('/care/handovers/suggestions', requirePermission('care:handover:create'), asyncHandler(async (req, res) => {
  ok(res, await care.handoverSuggestions(typeof req.query.shiftDate === 'string' ? req.query.shiftDate : new Date().toISOString().slice(0, 10)))
}))
guarded.get('/care/handovers', requirePermission('care:handover:view'), asyncHandler(async (_req, res) => ok(res, await care.listHandovers())))
guarded.post('/care/handovers', requirePermission('care:handover:create'), asyncHandler(async (req, res) => ok(res, await care.createHandover(req.body))))
guarded.post('/care/handovers/:id/confirm', requirePermission('care:handover:edit'), asyncHandler(async (req, res) => {
  await care.confirmHandover(toId(req.params.id))
  ok(res, true)
}))

guarded.get('/med/drugs', requirePermission('med:drug:view'), asyncHandler(async (_req, res) => ok(res, await med.listDrugs())))
guarded.post('/med/drugs', requirePermission('med:drug:edit'), asyncHandler(async (req, res) => ok(res, await med.saveDrug(req.body))))
guarded.patch('/med/drugs/:id', requirePermission('med:drug:edit'), asyncHandler(async (req, res) => ok(res, await med.updateDrug(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/med/drugs/:id', requirePermission('med:drug:edit'), asyncHandler(async (req, res) => {
  await med.deleteDrug(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/med/warehouses', requirePermission('med:stock:view'), asyncHandler(async (_req, res) => ok(res, await med.listWarehouses())))
guarded.post('/med/warehouses', requirePermission('med:stock:edit'), asyncHandler(async (req, res) => ok(res, await med.saveWarehouse(req.body))))
guarded.patch('/med/warehouses/:id', requirePermission('med:stock:edit'), asyncHandler(async (req, res) => ok(res, await med.updateWarehouse(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/med/warehouses/:id', requirePermission('med:stock:edit'), asyncHandler(async (req, res) => {
  await med.deleteWarehouse(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/med/stocks', requirePermission('med:stock:view'), asyncHandler(async (_req, res) => ok(res, await med.listStocks())))
guarded.post('/med/stock-bills', requirePermission('med:stock:create'), asyncHandler(async (req, res) => ok(res, await med.createStockBill(req.body))))
guarded.post('/med/stock-bills/:id/confirm', requirePermission('med:stock:edit'), asyncHandler(async (req, res) => {
  await med.confirmStockBill(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/med/own-drugs', requirePermission('med:own:view'), asyncHandler(async (req, res) => ok(res, await med.listOwnDrugs(typeof req.query.elderId === 'string' ? req.query.elderId : undefined))))
guarded.post('/med/own-drugs', requirePermission('med:own:create'), asyncHandler(async (req, res) => ok(res, await med.receiveOwnDrug(req.body))))
guarded.post('/med/own-drugs/:id/return', requirePermission('med:own:edit'), asyncHandler(async (req, res) => {
  await med.returnOwnDrug(toId(req.params.id), String(req.body.qty))
  ok(res, true)
}))
guarded.get('/med/own-drugs/:id/txns', requirePermission('med:own:view'), asyncHandler(async (req, res) => ok(res, await med.ownDrugTxns(toId(req.params.id)))))
guarded.get('/med/todos', requirePermission('med:order:view'), asyncHandler(async (req, res) => ok(res, await med.listTodos({
  date: typeof req.query.date === 'string' ? req.query.date : undefined,
  elderId: typeof req.query.elderId === 'string' ? req.query.elderId : undefined,
}))))
guarded.post('/med/order-items/:id/time-points', requirePermission('med:order:edit'), asyncHandler(async (req, res) => ok(res, await med.setTimePoints(toId(req.params.id), String(req.body.timePoints ?? '')))))
guarded.get('/med/orders', requirePermission('med:order:view'), asyncHandler(async (_req, res) => ok(res, await med.listOrders())))
guarded.post('/med/orders', requirePermission('med:order:create'), asyncHandler(async (req, res) => ok(res, await med.createOrder(req.body))))
guarded.post('/med/orders/:id/stop', requirePermission('med:order:edit'), asyncHandler(async (req, res) => {
  await med.stopOrder(toId(req.params.id))
  ok(res, true)
}))
guarded.post('/med/dispenses', requirePermission('med:dispense:create'), asyncHandler(async (req, res) => ok(res, await med.dispense(req.body))))
guarded.get('/med/alerts/expiry', requirePermission('med:stock:view'), asyncHandler(async (_req, res) => ok(res, await med.expiryAlerts())))
guarded.get('/med/alerts/quantity', requirePermission('med:stock:view'), asyncHandler(async (_req, res) => ok(res, await med.quantityAlerts())))

guarded.get('/diet/dishes', requirePermission('diet:dish:view'), asyncHandler(async (_req, res) => ok(res, await diet.listDishes())))
guarded.post('/diet/dishes', requirePermission('diet:dish:edit'), asyncHandler(async (req, res) => ok(res, await diet.saveDish(req.body))))
guarded.patch('/diet/dishes/:id', requirePermission('diet:dish:edit'), asyncHandler(async (req, res) => ok(res, await diet.updateDish(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/diet/dishes/:id', requirePermission('diet:dish:edit'), asyncHandler(async (req, res) => {
  await diet.deleteDish(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/diet/menus', requirePermission('diet:menu:view'), asyncHandler(async (req, res) => ok(res, await diet.listMenus(typeof req.query.date === 'string' ? req.query.date : undefined))))
guarded.post('/diet/menus', requirePermission('diet:menu:edit'), asyncHandler(async (req, res) => ok(res, await diet.saveMenu(req.body))))
guarded.post('/diet/menus/:id/publish', requirePermission('diet:menu:edit'), asyncHandler(async (req, res) => {
  await diet.publishMenu(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/diet/taboos', requirePermission('diet:taboo:view'), asyncHandler(async (req, res) => ok(res, await diet.listTaboos(typeof req.query.elderId === 'string' ? req.query.elderId : undefined))))
guarded.post('/diet/taboos', requirePermission('diet:taboo:edit'), asyncHandler(async (req, res) => ok(res, await diet.saveTaboo(req.body))))
guarded.get('/diet/plans', requirePermission('diet:plan:view'), asyncHandler(async (req, res) => ok(res, await diet.listDietPlans(typeof req.query.elderId === 'string' ? req.query.elderId : undefined))))
guarded.post('/diet/plans', requirePermission('diet:plan:edit'), asyncHandler(async (req, res) => ok(res, await diet.saveDietPlan(req.body))))
guarded.get('/diet/deliveries', requirePermission('diet:delivery:sign'), asyncHandler(async (req, res) => ok(res, await diet.listDeliveries(typeof req.query.date === 'string' ? req.query.date : undefined))))
guarded.post('/diet/deliveries/:id/sign', requirePermission('diet:delivery:sign'), asyncHandler(async (req, res) => {
  await diet.signDelivery(toId(req.params.id), String(req.body.status), req.body.remark)
  ok(res, true)
}))
guarded.get('/diet/intake', requirePermission('diet:plan:view'), asyncHandler(async (req, res) => ok(res, await diet.intake(String(req.query.elderId ?? ''), typeof req.query.date === 'string' ? req.query.date : undefined))))

guarded.get('/ae/types', asyncHandler(async (_req, res) => {
  if (!actor().permissions.has('ae:type:view') && !actor().permissions.has('ae:event:view') && !actor().permissions.has('ae:event:create')) {
    res.status(403).json({ code: 403, message: '没有权限', data: null })
    return
  }
  ok(res, await ae.listTypes())
}))
guarded.post('/ae/types', requirePermission('ae:type:edit'), asyncHandler(async (req, res) => ok(res, await ae.saveType(req.body))))
guarded.patch('/ae/types/:id', requirePermission('ae:type:edit'), asyncHandler(async (req, res) => ok(res, await ae.updateType(toId(req.params.id), Number(req.body.version), req.body))))
guarded.delete('/ae/types/:id', requirePermission('ae:type:edit'), asyncHandler(async (req, res) => {
  await ae.deleteType(toId(req.params.id))
  ok(res, true)
}))
guarded.get('/ae/events', requirePermission('ae:event:view'), validate(z.object({ query: pageQuery.extend({ status: z.string().optional() }) })), asyncHandler(async (_req, res) => {
  const input = res.locals.input as { query: { page: number; pageSize: number; status?: string } }
  ok(res, await ae.listEvents(input.query))
}))
guarded.post('/ae/events', requirePermission('ae:event:create'), asyncHandler(async (req, res) => ok(res, await ae.createEvent(req.body))))
guarded.get('/ae/events/:id', requirePermission('ae:event:view'), asyncHandler(async (req, res) => ok(res, await ae.getEvent(toId(req.params.id)))))
guarded.post('/ae/events/:id/follow', requirePermission('ae:event:edit'), asyncHandler(async (req, res) => {
  await ae.followEvent(toId(req.params.id), req.body)
  ok(res, true)
}))
guarded.post('/ae/events/:id/close', requirePermission('ae:event:close'), asyncHandler(async (req, res) => {
  await ae.closeEvent(toId(req.params.id), String(req.body.result ?? ''))
  ok(res, true)
}))
guarded.post('/ae/events/:id/reopen', requirePermission('ae:event:reopen'), asyncHandler(async (req, res) => {
  await ae.reopenEvent(toId(req.params.id), String(req.body.reason ?? ''))
  ok(res, true)
}))
guarded.get('/ae/stats', requirePermission('ae:analysis:view'), asyncHandler(async (_req, res) => ok(res, await ae.stats())))
guarded.post('/ae/analyses', requirePermission('ae:analysis:view'), asyncHandler(async (req, res) => ok(res, await ae.saveAnalysis(req.body))))

guarded.get('/staff/profile', asyncHandler(async (_req, res) => ok(res, await staff.profile())))
guarded.get('/staff/workbench', asyncHandler(async (_req, res) => ok(res, await staff.workbench())))
guarded.get('/staff/elders', asyncHandler(async (req, res) => ok(res, await staff.searchElders(typeof req.query.keyword === 'string' ? req.query.keyword : undefined))))
guarded.get('/staff/elders/:id', asyncHandler(async (req, res) => ok(res, await staff.elderSummary(toId(req.params.id)))))

guarded.get('/rpt/elders', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.elders())
}))
guarded.get('/rpt/employees', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.employees())
}))
guarded.get('/rpt/flow', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.flow(typeof req.query.from === 'string' ? req.query.from : undefined, typeof req.query.to === 'string' ? req.query.to : undefined))
}))
guarded.get('/rpt/occupancy', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.occupancy())
}))
guarded.get('/rpt/reception', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.reception(typeof req.query.from === 'string' ? req.query.from : undefined, typeof req.query.to === 'string' ? req.query.to : undefined))
}))
guarded.get('/rpt/visits', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.visits())
}))
guarded.get('/rpt/income', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.income())
}))
guarded.get('/rpt/arrears', requirePermission('rpt:view'), asyncHandler(async (req, res) => {
  rpt.assertReportScope(typeof req.query.group === 'string' ? req.query.group : undefined)
  ok(res, await rpt.arrears())
}))
guarded.post('/rpt/:report/export', requirePermission('rpt:export'), asyncHandler(async (req, res) => ok(res, await rpt.exportReport(req.params.report, String(req.body.reason ?? '')))))
