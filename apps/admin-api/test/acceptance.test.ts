import { prisma } from '@yanglao/prisma'
import bcrypt from 'bcrypt'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { testHooks } from '../src/services/test-hooks.js'

const app = createApp()

interface LoginData {
  accessToken: string
  orgs: { id: string; code: string }[]
}

async function login(username = 'admin', password = 'Admin@123456') {
  return request(app).post('/api/auth/login').send({ username, password })
}

function auth(token: string, orgId: string) {
  return { Authorization: `Bearer ${token}`, 'X-Org-Id': orgId }
}

async function layout(orgId: bigint, stamp: string) {
  const building = await prisma.bedBuilding.create({ data: { orgId, code: `B${stamp}`, name: `楼${stamp}` } })
  const floor = await prisma.bedFloor.create({ data: { orgId, buildingId: building.id, code: '1', name: '一层' } })
  const room = await prisma.bedRoom.create({ data: { orgId, floorId: floor.id, roomNo: `R${stamp}` } })
  const bed = await prisma.bedBed.create({ data: { orgId, roomId: room.id, bedNo: '1', status: 'vacant' } })
  return bed
}

describe('acceptance', () => {
  let token = ''
  let demoId = ''
  let otherId = ''
  let groupId = 0n

  beforeAll(async () => {
    const admin = await prisma.sysUser.findFirst({ where: { username: 'admin', deleted: false } })
    if (!admin) throw new Error('请先对 yanglao_test 执行 seed')
    const session = await login()
    expect(session.status).toBe(200)
    const data = session.body.data as LoginData
    token = data.accessToken
    const demo = await prisma.orgInstitution.findFirstOrThrow({ where: { code: 'DEMO' } })
    const other = await prisma.orgInstitution.findFirstOrThrow({ where: { code: 'OTHER' } })
    const group = await prisma.orgInstitution.findFirstOrThrow({ where: { code: 'GROUP' } })
    demoId = demo.id.toString()
    otherId = other.id.toString()
    groupId = group.id
  })

  afterAll(async () => {
    testHooks.failAdmissionAfterBed = false
    await prisma.$disconnect()
  })

  it('未授权机构返回 403', async () => {
    const res = await request(app).get('/api/orgs').set(auth(token, otherId))
    expect(res.status).toBe(403)
    expect(res.body.code).toBe(403)
  })

  it('停用用户的下一次请求返回 401', async () => {
    const stamp = Date.now().toString(36)
    const username = `off${stamp}`
    const password = 'Secret@123456'
    const user = await prisma.sysUser.create({
      data: {
        username,
        passwordHash: await bcrypt.hash(password, 10),
        displayName: '停用测试',
        status: 'enabled',
        defaultOrgId: BigInt(demoId),
      },
    })
    await prisma.sysUserOrgScope.create({ data: { userId: user.id, orgId: BigInt(demoId) } })
    const signed = await login(username, password)
    expect(signed.status).toBe(200)
    const access = (signed.body.data as LoginData).accessToken
    await prisma.sysUser.update({ where: { id: user.id }, data: { status: 'disabled' } })
    const res = await request(app).get('/api/orgs').set(auth(access, demoId))
    expect(res.status).toBe(401)
  })

  it('跨机构读取档案返回 403', async () => {
    const stamp = Date.now().toString(36)
    const elder = await prisma.eldElder.create({
      data: {
        orgId: BigInt(otherId),
        groupId,
        archiveNo: `EA${stamp}`,
        name: '其他机构老人',
        missingContactReason: '测试',
      },
    })
    const res = await request(app).get(`/api/elders/${elder.id}`).set(auth(token, demoId))
    expect(res.status).toBe(403)
  })

  it('并发锁床只有一方成功', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, stamp)
    const first = await prisma.chkReservation.create({
      data: { orgId, reservationNo: `RV${stamp}A`, elderName: '甲', status: 'applied' },
    })
    const second = await prisma.chkReservation.create({
      data: { orgId, reservationNo: `RV${stamp}B`, elderName: '乙', status: 'applied' },
    })
    const holdUntil = new Date(Date.now() + 3600_000).toISOString()
    const body = (reservationId: bigint) => ({
      reservationId: reservationId.toString(),
      bedId: bed.id.toString(),
      version: bed.version,
      holdUntil,
    })
    const [left, right] = await Promise.all([
      request(app).post('/api/chk/holds').set(auth(token, demoId)).send(body(first.id)),
      request(app).post('/api/chk/holds').set(auth(token, demoId)).send(body(second.id)),
    ])
    const statuses = [left.status, right.status].sort()
    expect(statuses).toEqual([200, 409])
    const stored = await prisma.bedBed.findFirstOrThrow({ where: { id: bed.id } })
    expect(stored.status).toBe('reserved')
    const holds = await prisma.chkBedHold.count({ where: { bedId: bed.id, status: 'holding', deleted: false } })
    expect(holds).toBe(1)
  })

  it('入院中途失败时床位回滚为空闲', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `A${stamp}`)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `AD${stamp}`, name: '入院回滚', missingContactReason: '测试' },
    })
    const scale = await prisma.chkAssessScale.create({ data: { orgId, code: `SC${stamp}`, name: '量表' } })
    const assessment = await prisma.chkAssessment.create({
      data: { orgId, elderId: elder.id, scaleId: scale.id, assessDate: new Date('2026-11-01'), status: 'confirmed' },
    })
    testHooks.failAdmissionAfterBed = true
    try {
      const res = await request(app).post('/api/chk/admissions').set(auth(token, demoId)).send({
        elderId: elder.id.toString(),
        bedId: bed.id.toString(),
        version: bed.version,
        assessmentId: assessment.id.toString(),
        admitDate: '2026-11-27',
      })
      expect(res.status).toBeGreaterThanOrEqual(400)
    } finally {
      testHooks.failAdmissionAfterBed = false
    }
    const stored = await prisma.bedBed.findFirstOrThrow({ where: { id: bed.id } })
    expect(stored.status).toBe('vacant')
    const admissions = await prisma.chkAdmission.count({ where: { elderId: elder.id, deleted: false } })
    expect(admissions).toBe(0)
  })

  it('护理任务重复完成返回 409', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `C${stamp}`)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `CT${stamp}`, name: '护理任务', missingContactReason: '测试' },
    })
    const admission = await prisma.chkAdmission.create({
      data: {
        orgId,
        admissionNo: `AD${stamp}`,
        elderId: elder.id,
        bedId: bed.id,
        admitDate: new Date('2026-11-01'),
        status: 'in_residence',
      },
    })
    const task = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate: new Date('2026-11-27'), status: 'pending' },
    })
    const first = await request(app).post(`/api/care/tasks/${task.id}/complete`).set(auth(token, demoId)).send({})
    const second = await request(app).post(`/api/care/tasks/${task.id}/complete`).set(auth(token, demoId)).send({})
    expect(first.status).toBe(200)
    expect(second.status).toBe(409)
  })

  it('同一账期第二张非作废账单被拒绝', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `F${stamp}`)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `BL${stamp}`, name: '账单', missingContactReason: '测试' },
    })
    await prisma.chkAdmission.create({
      data: {
        orgId,
        admissionNo: `BL${stamp}`,
        elderId: elder.id,
        bedId: bed.id,
        admitDate: new Date('2026-11-01'),
        status: 'in_residence',
      },
    })
    let period = ''
    for (let year = 2400; year < 2600 && !period; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        const candidate = `${year}-${String(month).padStart(2, '0')}`
        const hit = await prisma.feeBill.findFirst({
          where: { orgId, period: candidate, deleted: false, status: { not: 'void' } },
        })
        if (!hit) {
          period = candidate
          break
        }
      }
    }
    const first = await request(app).post('/api/fee/bills/generate').set(auth(token, demoId)).send({ period })
    const second = await request(app).post('/api/fee/bills/generate').set(auth(token, demoId)).send({ period })
    expect(first.status).toBe(200)
    expect(second.status).toBe(409)
  })

  it('已停止联系不能填写回访时间', async () => {
    const created = await request(app).post('/api/rcp/consultations').set(auth(token, demoId)).send({
      consultantName: '停止联系',
      elderName: '回访测试',
      stopContact: true,
    })
    expect(created.status).toBe(200)
    const blocked = await request(app).patch(`/api/rcp/consultations/${created.body.data.id}`).set(auth(token, demoId)).send({
      version: created.body.data.version,
      stopContact: true,
      nextContactAt: '2026-12-01T09:00:00.000Z',
    })
    expect(blocked.status).toBe(400)
  })

  it('占用中的床位不能停用', async () => {
    const bed = await layout(BigInt(demoId), `O${Date.now().toString(36)}`)
    await prisma.bedBed.update({ where: { id: bed.id }, data: { status: 'occupied' } })
    const res = await request(app).post(`/api/bed/beds/${bed.id}/status`).set(auth(token, demoId)).send({
      version: bed.version,
      status: 'disabled',
      reason: '维修',
    })
    expect(res.status).toBe(400)
    const stored = await prisma.bedBed.findFirstOrThrow({ where: { id: bed.id } })
    expect(stored.status).toBe('occupied')
  })

  it('已使用的体检项目只能停用', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `EX${stamp}`, name: '体检', missingContactReason: '测试' },
    })
    const item = await prisma.eldExamItem.create({ data: { orgId, code: `EX${stamp}`, name: '血压' } })
    const record = await prisma.eldExamRecord.create({
      data: { orgId, elderId: elder.id, examDate: new Date('2026-11-01') },
    })
    await prisma.eldExamResult.create({ data: { recordId: record.id, examItemId: item.id, resultValue: '120' } })
    const res = await request(app).post(`/api/eld/exam-items/${item.id}/disable`).set(auth(token, demoId))
    expect(res.status).toBe(200)
    const stored = await prisma.eldExamItem.findFirstOrThrow({ where: { id: item.id } })
    expect(stored.deleted).toBe(false)
    expect(stored.status).toBe('disabled')
  })

  it('请假保床不释放床位', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `L${stamp}`)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `LV${stamp}`, name: '请假', missingContactReason: '测试' },
    })
    await prisma.bedBed.update({ where: { id: bed.id }, data: { status: 'occupied', elderId: elder.id } })
    const admission = await prisma.chkAdmission.create({
      data: {
        orgId,
        admissionNo: `LV${stamp}`,
        elderId: elder.id,
        bedId: bed.id,
        admitDate: new Date('2026-11-01'),
        status: 'in_residence',
      },
    })
    const res = await request(app).post('/api/care/leaves').set(auth(token, demoId)).send({
      admissionId: admission.id.toString(),
      startAt: '2026-11-27T08:00:00.000Z',
      keepBed: true,
      reason: '回家',
    })
    expect(res.status).toBe(200)
    const stored = await prisma.bedBed.findFirstOrThrow({ where: { id: bed.id } })
    expect(stored.status).toBe('occupied')
    expect(stored.elderId).toBe(elder.id)
  })

  it('拒用发药不扣库存', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `MD${stamp}`, name: '发药', missingContactReason: '测试' },
    })
    const warehouse = await prisma.medWarehouse.create({ data: { orgId, name: `仓${stamp}`, whType: 'store' } })
    const drug = await prisma.medDrug.create({ data: { orgId, code: `DG${stamp}`, name: '测试药', unit: '盒' } })
    const stock = await prisma.medStock.create({
      data: { orgId, warehouseId: warehouse.id, drugId: drug.id, batchNo: `B${stamp}`, expireDate: new Date('2027-12-31'), qty: '5' },
    })
    const order = await prisma.medOrder.create({
      data: { orgId, elderId: elder.id, orderNo: `MO${stamp}`, startDate: new Date('2026-11-01'), status: 'active' },
    })
    const item = await prisma.medOrderItem.create({
      data: { orderId: order.id, drugSource: 'stock', drugId: drug.id, drugName: '测试药' },
    })
    const res = await request(app).post('/api/med/dispenses').set(auth(token, demoId)).send({
      orderItemId: item.id.toString(),
      qty: '1',
      result: 'refused',
      remark: '拒用',
    })
    expect(res.status).toBe(200)
    const stored = await prisma.medStock.findFirstOrThrow({ where: { id: stock.id } })
    expect(Number(stored.qty)).toBe(5)
  })

  it('押金流水不写入账户', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `P${stamp}`)
    const elder = await prisma.eldElder.create({
      data: { orgId, groupId, archiveNo: `DP${stamp}`, name: '押金', missingContactReason: '测试' },
    })
    const admission = await prisma.chkAdmission.create({
      data: {
        orgId,
        admissionNo: `DP${stamp}`,
        elderId: elder.id,
        bedId: bed.id,
        admitDate: new Date('2026-11-01'),
        status: 'in_residence',
      },
    })
    const account = await prisma.feeAccount.create({
      data: { orgId, elderId: elder.id, admissionId: admission.id, balance: '0' },
    })
    const deposit = await prisma.feeDeposit.create({ data: { orgId, admissionId: admission.id, amountBalance: '0' } })
    const res = await request(app).post(`/api/fee/deposits/${deposit.id}/collect`).set(auth(token, demoId)).send({ amount: '100.00' })
    expect(res.status).toBe(200)
    const stored = await prisma.feeAccount.findFirstOrThrow({ where: { id: account.id } })
    expect(Number(stored.balance)).toBe(0)
    expect(await prisma.feeAccountTxn.count({ where: { accountId: account.id } })).toBe(0)
    expect(await prisma.feeDepositTxn.count({ where: { depositId: deposit.id } })).toBe(1)
  })

  it('不良事件可以关闭后重开', async () => {
    const stamp = Date.now().toString(36)
    const type = await prisma.aeEventType.create({ data: { orgId: BigInt(demoId), code: `AE${stamp}`, name: '跌倒' } })
    const created = await request(app).post('/api/ae/events').set(auth(token, demoId)).send({
      eventTypeId: type.id.toString(),
      occurAt: '2026-11-27T10:00:00.000Z',
      description: '走廊跌倒',
    })
    expect(created.status).toBe(200)
    const id = created.body.data.id as string
    const closed = await request(app).post(`/api/ae/events/${id}/close`).set(auth(token, demoId)).send({ result: '已处理' })
    expect(closed.status).toBe(200)
    expect((await prisma.aeEvent.findFirstOrThrow({ where: { id: BigInt(id) } })).status).toBe('closed')
    const reopened = await request(app).post(`/api/ae/events/${id}/reopen`).set(auth(token, demoId)).send({ reason: '补充情况' })
    expect(reopened.status).toBe(200)
    expect((await prisma.aeEvent.findFirstOrThrow({ where: { id: BigInt(id) } })).status).toBe('following')
  })

  it('主数据改名后列表可见，删除后仍留在库中', async () => {
    const stamp = Date.now().toString(36)
    const created = await request(app).post('/api/hr/departments').set(auth(token, demoId)).send({ code: `D${stamp}`, name: '原部门' })
    expect(created.status).toBe(200)
    const id = created.body.data.id as string
    const renamed = await request(app).patch(`/api/hr/departments/${id}`).set(auth(token, demoId)).send({
      version: created.body.data.version,
      name: '新部门',
    })
    expect(renamed.status).toBe(200)
    const listed = await request(app).get('/api/hr/departments').set(auth(token, demoId))
    expect(listed.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ id, name: '新部门' })]))
    const removed = await request(app).delete(`/api/hr/departments/${id}`).set(auth(token, demoId))
    expect(removed.status).toBe(200)
    const after = await request(app).get('/api/hr/departments').set(auth(token, demoId))
    expect((after.body.data as { id: string }[]).some((row) => row.id === id)).toBe(false)
    const stored = await prisma.hrDepartment.findFirst({ where: { id: BigInt(id) } })
    expect(stored?.deleted).toBe(true)
    const again = await request(app).post('/api/hr/departments').set(auth(token, demoId)).send({ code: `D${stamp}`, name: '复用编码' })
    expect(again.status).toBe(200)
  })

  it('已被员工引用的岗位不能删除', async () => {
    const stamp = Date.now().toString(36)
    const position = await request(app).post('/api/hr/positions').set(auth(token, demoId)).send({ code: `P${stamp}`, name: '护理员' })
    expect(position.status).toBe(200)
    const hired = await request(app).post('/api/hr/employees').set(auth(token, demoId)).send({
      empNo: `E${stamp}`,
      name: '引用员工',
      positionId: position.body.data.id,
    })
    expect(hired.status).toBe(200)
    const removed = await request(app).delete(`/api/hr/positions/${position.body.data.id}`).set(auth(token, demoId))
    expect(removed.status).toBe(400)
    expect(removed.body.message).toBe('岗位已被员工引用，只能停用')
  })

  it('再次保存菜品后旧营养仍在且已删除', async () => {
    const stamp = Date.now().toString(36)
    const created = await request(app).post('/api/diet/dishes').set(auth(token, demoId)).send({
      name: `粥${stamp}`,
      nutrients: [{ nutrientName: '能量', amount: '1', unit: 'kcal' }],
    })
    expect(created.status).toBe(200)
    const id = created.body.data.id as string
    const saved = await request(app).post('/api/diet/dishes').set(auth(token, demoId)).send({
      id,
      version: created.body.data.version,
      name: `粥${stamp}`,
      nutrients: [{ nutrientName: '蛋白质', amount: '2', unit: 'g' }],
    })
    expect(saved.status).toBe(200)
    const rows = await prisma.dietNutrient.findMany({ where: { dishId: BigInt(id) } })
    expect(rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ nutrientName: '能量', deleted: true }),
      expect.objectContaining({ nutrientName: '蛋白质', deleted: false }),
    ]))
    const listed = await request(app).get('/api/diet/dishes').set(auth(token, demoId))
    const dish = (listed.body.data as { id: string; nutrients: { nutrientName: string }[] }[]).find((row) => row.id === id)
    expect(dish?.nutrients.map((item) => item.nutrientName)).toEqual(['蛋白质'])
  })

  it('暂停或已登记的护理任务不能再次登记', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `K${stamp}`)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `SK${stamp}`, name: '跳过', missingContactReason: '测试' } })
    const admission = await prisma.chkAdmission.create({
      data: { orgId, admissionNo: `SK${stamp}`, elderId: elder.id, bedId: bed.id, admitDate: new Date('2026-11-01'), status: 'in_residence' },
    })
    const paused = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate: new Date('2026-12-02'), status: 'paused' },
    })
    const skipped = await request(app).post(`/api/care/tasks/${paused.id}/skip`).set(auth(token, demoId)).send({ reason: '暂停' })
    expect(skipped.status).toBe(409)
    const pending = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate: new Date('2026-12-03'), status: 'pending' },
    })
    const done = await request(app).post(`/api/care/tasks/${pending.id}/skip`).set(auth(token, demoId)).send({ reason: '老人拒绝' })
    expect(done.status).toBe(200)
    const again = await request(app).post(`/api/care/tasks/${pending.id}/complete`).set(auth(token, demoId)).send({})
    expect(again.status).toBe(409)
  })

  it('替班后未完成任务转给新执行人', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `SB${stamp}`)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `SB${stamp}`, name: '替班', missingContactReason: '测试' } })
    const admission = await prisma.chkAdmission.create({
      data: { orgId, admissionNo: `SB${stamp}`, elderId: elder.id, bedId: bed.id, admitDate: new Date('2026-11-01'), status: 'in_residence' },
    })
    const from = await prisma.hrEmployee.create({ data: { orgId, empNo: `A${stamp}`, name: '交班人' } })
    const to = await prisma.hrEmployee.create({ data: { orgId, empNo: `B${stamp}`, name: '接班人' } })
    const shift = await prisma.careShift.create({
      data: { orgId, name: `班${stamp}`, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T16:00:00Z') },
    })
    const scheduleDate = new Date('2026-12-02')
    const schedule = await prisma.careSchedule.create({
      data: { orgId, scheduleDate, shiftId: shift.id, employeeId: from.id, status: 'published' },
    })
    const task = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate, shiftId: shift.id, assigneeId: from.id, status: 'pending' },
    })
    const substituted = await request(app).post(`/api/care/schedules/${schedule.id}/substitute`).set(auth(token, demoId)).send({ employeeId: to.id.toString(), reason: '替班' })
    expect(substituted.status).toBe(200)
    const moved = await prisma.careTask.findFirstOrThrow({ where: { id: task.id } })
    expect(moved.assigneeId).toBe(to.id)
    expect(moved.status).toBe('pending')
  })

  it('跨午夜班次仍按班次开始日期查看任务', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const now = new Date()
    const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
    const today = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`)
    const scheduleDate = new Date(today)
    let start: Date
    let end: Date
    if (minutes <= 23 * 60 + 20) {
      scheduleDate.setUTCDate(scheduleDate.getUTCDate() - 1)
      start = new Date('1970-01-01T22:00:00Z')
      const endMinutes = Math.min(minutes + 20, 23 * 60 + 59)
      end = new Date(`1970-01-01T${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}:00Z`)
    } else {
      const startMinutes = minutes - 30
      start = new Date(`1970-01-01T${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:${String(startMinutes % 60).padStart(2, '0')}:00Z`)
      end = new Date('1970-01-01T00:30:00Z')
    }
    const employee = await prisma.hrEmployee.create({ data: { orgId, empNo: `N${stamp}`, name: '夜班' } })
    const password = 'Secret@123456'
    const user = await prisma.sysUser.create({
      data: {
        username: `night${stamp}`,
        passwordHash: await bcrypt.hash(password, 10),
        displayName: '夜班',
        status: 'enabled',
        defaultOrgId: orgId,
        employeeId: employee.id,
      },
    })
    await prisma.sysUserOrgScope.create({ data: { userId: user.id, orgId } })
    const role = await prisma.sysRole.findFirstOrThrow({ where: { code: 'super_admin', deleted: false } })
    await prisma.sysUserRole.create({ data: { userId: user.id, roleId: role.id, orgId } })
    const shift = await prisma.careShift.create({
      data: { orgId, name: `夜${stamp}`, startTime: start, endTime: end, crossMidnight: true },
    })
    await prisma.careSchedule.create({
      data: { orgId, scheduleDate, shiftId: shift.id, employeeId: employee.id, status: 'published' },
    })
    const bed = await layout(orgId, `N${stamp}`)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `N${stamp}`, name: '夜班老人', missingContactReason: '测试' } })
    const admission = await prisma.chkAdmission.create({
      data: { orgId, admissionNo: `N${stamp}`, elderId: elder.id, bedId: bed.id, admitDate: new Date('2026-11-01'), status: 'in_residence' },
    })
    await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate, shiftId: shift.id, assigneeId: employee.id, status: 'pending' },
    })
    const signed = await login(user.username, password)
    const access = (signed.body.data as LoginData).accessToken
    const date = scheduleDate.toISOString().slice(0, 10)
    const tasks = await request(app).get('/api/care/tasks').query({ date, scope: 'mine' }).set(auth(access, demoId))
    expect(tasks.status).toBe(200)
    expect(tasks.body.data).toEqual(expect.arrayContaining([expect.objectContaining({ elderName: '夜班老人' })]))
    const board = await request(app).get('/api/staff/workbench').set(auth(access, demoId))
    expect(board.status).toBe(200)
    expect(board.body.data.shift.scheduleDate).toBe(date)
  })

  it('重复请假被拒绝，返院恢复后续任务', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `LV${stamp}`)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `LV${stamp}`, name: '请假', missingContactReason: '测试' } })
    const admission = await prisma.chkAdmission.create({
      data: { orgId, admissionNo: `LV${stamp}`, elderId: elder.id, bedId: bed.id, admitDate: new Date('2026-11-01'), status: 'in_residence' },
    })
    const scheduleDate = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`)
    const task = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate, status: 'pending' },
    })
    const first = await request(app).post('/api/care/leaves').set(auth(token, demoId)).send({
      admissionId: admission.id.toString(),
      startAt: new Date().toISOString(),
      reason: '外出',
    })
    expect(first.status).toBe(200)
    const paused = await prisma.careTask.findFirstOrThrow({ where: { id: task.id } })
    expect(paused.status).toBe('paused')
    const second = await request(app).post('/api/care/leaves').set(auth(token, demoId)).send({
      admissionId: admission.id.toString(),
      startAt: new Date().toISOString(),
    })
    expect(second.status).toBe(400)
    const returned = await request(app).post(`/api/care/leaves/${first.body.data.id}/return`).set(auth(token, demoId)).send({ actualReturnAt: new Date().toISOString() })
    expect(returned.status).toBe(200)
    const restored = await prisma.careTask.findFirstOrThrow({ where: { id: task.id } })
    expect(restored.status).toBe('pending')
  })

  it('只有接班人可以确认交接且不改变任务状态', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const from = await prisma.hrEmployee.create({ data: { orgId, empNo: `HF${stamp}`, name: '交' } })
    const to = await prisma.hrEmployee.create({ data: { orgId, empNo: `HT${stamp}`, name: '接' } })
    const shift = await prisma.careShift.create({
      data: { orgId, name: `交接${stamp}`, startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T16:00:00Z') },
    })
    const bed = await layout(orgId, `H${stamp}`)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `H${stamp}`, name: '交接', missingContactReason: '测试' } })
    const admission = await prisma.chkAdmission.create({
      data: { orgId, admissionNo: `H${stamp}`, elderId: elder.id, bedId: bed.id, admitDate: new Date('2026-11-01'), status: 'in_residence' },
    })
    const task = await prisma.careTask.create({
      data: { orgId, admissionId: admission.id, elderId: elder.id, scheduleDate: new Date('2026-12-02'), status: 'pending' },
    })
    const handover = await prisma.careHandover.create({
      data: {
        orgId,
        shiftDate: new Date('2026-12-02'),
        fromShiftId: shift.id,
        toShiftId: shift.id,
        fromEmployeeId: from.id,
        toEmployeeId: to.id,
        status: 'draft',
        items: { create: [{ itemType: 'task', bizId: task.id, content: '未完成' }] },
      },
    })
    const denied = await request(app).post(`/api/care/handovers/${handover.id}/confirm`).set(auth(token, demoId))
    expect(denied.status).toBe(403)
    const password = 'Secret@123456'
    const user = await prisma.sysUser.create({
      data: { username: `ho${stamp}`, passwordHash: await bcrypt.hash(password, 10), displayName: '接班', status: 'enabled', defaultOrgId: orgId, employeeId: to.id },
    })
    await prisma.sysUserOrgScope.create({ data: { userId: user.id, orgId } })
    const role = await prisma.sysRole.findFirstOrThrow({ where: { code: 'super_admin', deleted: false } })
    await prisma.sysUserRole.create({ data: { userId: user.id, roleId: role.id, orgId } })
    const signed = await login(user.username, password)
    const access = (signed.body.data as LoginData).accessToken
    const confirmed = await request(app).post(`/api/care/handovers/${handover.id}/confirm`).set(auth(access, demoId))
    expect(confirmed.status).toBe(200)
    const stored = await prisma.careTask.findFirstOrThrow({ where: { id: task.id } })
    expect(stored.status).toBe('pending')
  })

  it('同一给药时点重复发药不重复扣库存', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `DP${stamp}`, name: '重复发药', missingContactReason: '测试' } })
    const warehouse = await prisma.medWarehouse.create({ data: { orgId, name: `仓${stamp}`, whType: 'store' } })
    const drug = await prisma.medDrug.create({ data: { orgId, code: `DP${stamp}`, name: '重复药', unit: '片' } })
    const stock = await prisma.medStock.create({
      data: { orgId, warehouseId: warehouse.id, drugId: drug.id, batchNo: `B${stamp}`, expireDate: new Date('2027-12-31'), qty: '5' },
    })
    const order = await prisma.medOrder.create({
      data: { orgId, elderId: elder.id, orderNo: `DP${stamp}`, startDate: new Date('2026-11-01'), status: 'active' },
    })
    const item = await prisma.medOrderItem.create({
      data: { orderId: order.id, drugSource: 'stock', drugId: drug.id, drugName: '重复药', timePoints: '08:00', status: 'active' },
    })
    const body = { orderItemId: item.id.toString(), qty: '1', result: 'given', planTime: '2026-12-02 08:00' }
    const first = await request(app).post('/api/med/dispenses').set(auth(token, demoId)).send(body)
    const second = await request(app).post('/api/med/dispenses').set(auth(token, demoId)).send(body)
    expect(first.status).toBe(200)
    expect(second.status).toBe(409)
    const stored = await prisma.medStock.findFirstOrThrow({ where: { id: stock.id } })
    expect(Number(stored.qty)).toBe(4)
  })

  it('清洁权限只能把待清洁改为空闲', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const bed = await layout(orgId, `CL${stamp}`)
    const clean = await prisma.sysPermission.findFirstOrThrow({ where: { code: 'bed:clean:complete' } })
    const board = await prisma.sysPermission.findFirstOrThrow({ where: { code: 'bed:board:view' } })
    const role = await prisma.sysRole.create({ data: { orgId, code: `clean${stamp}`, name: '保洁', dataScope: 'org', status: 'enabled' } })
    await prisma.sysRolePermission.createMany({ data: [{ roleId: role.id, permissionId: clean.id }, { roleId: role.id, permissionId: board.id }] })
    const password = 'Secret@123456'
    const user = await prisma.sysUser.create({
      data: { username: `cl${stamp}`, passwordHash: await bcrypt.hash(password, 10), displayName: '保洁', status: 'enabled', defaultOrgId: orgId },
    })
    await prisma.sysUserOrgScope.create({ data: { userId: user.id, orgId } })
    await prisma.sysUserRole.create({ data: { userId: user.id, roleId: role.id, orgId } })
    const signed = await login(user.username, password)
    const access = (signed.body.data as LoginData).accessToken
    const blocked = await request(app).post(`/api/bed/beds/${bed.id}/status`).set(auth(access, demoId)).send({ version: bed.version, status: 'disabled', reason: '停用' })
    expect(blocked.status).toBe(403)
    await prisma.bedBed.update({ where: { id: bed.id }, data: { status: 'to_clean' } })
    const cleaned = await request(app).post(`/api/bed/beds/${bed.id}/clean`).set(auth(access, demoId)).send({ version: bed.version })
    expect(cleaned.status).toBe(200)
    const stored = await prisma.bedBed.findFirstOrThrow({ where: { id: bed.id } })
    expect(stored.status).toBe('vacant')
    const again = await request(app).post(`/api/bed/beds/${bed.id}/clean`).set(auth(access, demoId)).send({ version: stored.version })
    expect(again.status).toBe(409)
  })

  it('评估缺项不能确认，答完后按选项计分', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const elder = await prisma.eldElder.create({ data: { orgId, groupId, archiveNo: `AS${stamp}`, name: '评估', missingContactReason: '测试' } })
    const scale = await prisma.chkAssessScale.create({ data: { orgId, code: `SC${stamp}`, name: '移动量表', status: 'enabled' } })
    await prisma.chkAssessScaleItem.create({
      data: { scaleId: scale.id, itemNo: '1', title: '进食', options: [{ value: 'a', label: '独立', score: 2 }], sortNo: 0 },
    })
    await prisma.chkAssessScaleItem.create({
      data: { scaleId: scale.id, itemNo: '2', title: '行走', options: [{ value: 'b', label: '协助', score: 1 }], sortNo: 1 },
    })
    const draft = await request(app).post('/api/chk/assessments').set(auth(token, demoId)).send({
      elderId: elder.id.toString(),
      scaleId: scale.id.toString(),
      answers: { '1': 'a' },
    })
    expect(draft.status).toBe(200)
    const missing = await request(app).post(`/api/chk/assessments/${draft.body.data.id}/confirm`).set(auth(token, demoId)).send({})
    expect(missing.status).toBe(400)
    const full = await request(app).post('/api/chk/assessments').set(auth(token, demoId)).send({
      elderId: elder.id.toString(),
      scaleId: scale.id.toString(),
      answers: { '1': 'a', '2': 'b' },
    })
    const confirmed = await request(app).post(`/api/chk/assessments/${full.body.data.id}/confirm`).set(auth(token, demoId)).send({})
    expect(confirmed.status).toBe(200)
    const stored = await prisma.chkAssessment.findFirstOrThrow({ where: { id: BigInt(full.body.data.id) } })
    expect(stored.status).toBe('confirmed')
    expect(Number(stored.totalScore)).toBe(3)
  })

  it('没有事件权限不能读取事件照片', async () => {
    const stamp = Date.now().toString(36)
    const orgId = BigInt(demoId)
    const type = await prisma.aeEventType.create({ data: { orgId, code: `AE${stamp}`, name: '跌倒' } })
    const event = await prisma.aeEvent.create({
      data: { orgId, eventNo: `AE${stamp}`, eventTypeId: type.id, occurAt: new Date(), description: '现场', severity: 'minor', status: 'reported' },
    })
    const uploaded = await request(app)
      .post('/api/sys/attachments')
      .set(auth(token, demoId))
      .field('bizType', 'ae_event')
      .field('bizId', event.id.toString())
      .attach('file', Buffer.from('现场记录'), { filename: 'note.txt', contentType: 'text/plain' })
    expect(uploaded.status).toBe(200)
    const password = 'Secret@123456'
    const user = await prisma.sysUser.create({
      data: { username: `ph${stamp}`, passwordHash: await bcrypt.hash(password, 10), displayName: '无事件', status: 'enabled', defaultOrgId: orgId },
    })
    await prisma.sysUserOrgScope.create({ data: { userId: user.id, orgId } })
    const signed = await login(user.username, password)
    const access = (signed.body.data as LoginData).accessToken
    const denied = await request(app).get('/api/sys/attachments').query({ page: 1, pageSize: 10, bizType: 'ae_event', bizId: event.id.toString() }).set(auth(access, demoId))
    expect(denied.status).toBe(403)
  })
})
