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
})
