import { prisma } from '@yanglao/prisma'
import fs from 'node:fs'
import path from 'node:path'
import request from 'supertest'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'

const app = createApp()

interface LoginData {
  accessToken: string
  orgs: { id: string }[]
}

function auth(token: string, orgId: string) {
  return { Authorization: `Bearer ${token}`, 'X-Org-Id': orgId }
}

describe('attachments', () => {
  let token = ''
  let demoId = ''
  let elderId = ''

  beforeAll(async () => {
    const admin = await prisma.sysUser.findFirst({ where: { username: 'admin', deleted: false } })
    if (!admin) throw new Error('请先对 yanglao_test 执行 seed')
    const session = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'Admin@123456' })
    expect(session.status).toBe(200)
    const data = session.body.data as LoginData
    token = data.accessToken
    const demo = await prisma.orgInstitution.findFirstOrThrow({ where: { code: 'DEMO' } })
    demoId = demo.id.toString()
    const created = await request(app).post('/api/elders').set(auth(token, demoId)).send({
      name: `附件测试${Date.now().toString(36)}`,
      missingContactReason: '测试待补',
    })
    expect(created.status).toBe(200)
    elderId = String((created.body.data as { id: string }).id)
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('替换照片时软删除旧附件，删除当前照片后清空照片地址', async () => {
    const firstPng = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer()
    const secondPng = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'blue' } }).png().toBuffer()
    const first = await request(app)
      .post('/api/sys/attachments')
      .set(auth(token, demoId))
      .field('bizType', 'elder_photo')
      .field('bizId', elderId)
      .attach('file', firstPng, 'first.png')
    expect(first.status).toBe(200)
    const firstRow = first.body.data as { id: string; fileUrl: string; objectKey: string }
    expect(firstRow.fileUrl.endsWith('.jpg')).toBe(true)
    expect(fs.existsSync(path.resolve('uploads', ...firstRow.objectKey.split('/')))).toBe(true)

    const second = await request(app)
      .post('/api/sys/attachments')
      .set(auth(token, demoId))
      .field('bizType', 'elder_photo')
      .field('bizId', elderId)
      .attach('file', secondPng, 'second.png')
    expect(second.status).toBe(200)
    const secondRow = second.body.data as { id: string; fileUrl: string; version: number; objectKey: string }
    const active = await prisma.sysAttachment.findMany({
      where: { bizId: BigInt(elderId), bizType: 'elder_photo', deleted: false },
    })
    expect(active.map((item) => item.id.toString())).toEqual([secondRow.id])
    const removed = await prisma.sysAttachment.findFirst({ where: { id: BigInt(firstRow.id) } })
    expect(removed?.deleted).toBe(true)
    expect(fs.existsSync(path.resolve('uploads', ...firstRow.objectKey.split('/')))).toBe(false)
    const elder = await prisma.eldElder.findFirst({ where: { id: BigInt(elderId) } })
    expect(elder?.photoUrl).toBe(secondRow.fileUrl)

    const conflict = await request(app)
      .delete(`/api/sys/attachments/${secondRow.id}`)
      .set(auth(token, demoId))
      .send({ version: secondRow.version + 1 })
    expect(conflict.status).toBe(409)
    expect(fs.existsSync(path.resolve('uploads', ...secondRow.objectKey.split('/')))).toBe(true)

    const deleted = await request(app)
      .delete(`/api/sys/attachments/${secondRow.id}`)
      .set(auth(token, demoId))
      .send({ version: secondRow.version })
    expect(deleted.status).toBe(200)
    const cleared = await prisma.eldElder.findFirst({ where: { id: BigInt(elderId) } })
    expect(cleared?.photoUrl).toBeNull()
    expect(fs.existsSync(path.resolve('uploads', ...secondRow.objectKey.split('/')))).toBe(false)
  })

  it('可以上传并列出文档，不支持的类型返回 400', async () => {
    const uploaded = await request(app)
      .post('/api/sys/attachments')
      .set(auth(token, demoId))
      .field('bizType', 'elder_file')
      .field('bizId', elderId)
      .attach('file', Buffer.from('%PDF-1.4\n'), { filename: '报告.pdf', contentType: 'application/pdf' })
    expect(uploaded.status).toBe(200)
    const row = uploaded.body.data as { id: string; fileName: string; version: number; fileUrl: string }
    expect(row.fileName).toBe('报告.pdf')
    const listed = await request(app)
      .get('/api/sys/attachments')
      .query({ bizType: 'elder_file', bizId: elderId, keyword: '报告', page: 1, pageSize: 20 })
      .set(auth(token, demoId))
    expect(listed.status).toBe(200)
    const list = (listed.body.data as { list: { id: string; fileUrl: string }[] }).list
    expect(list.some((item) => item.id === row.id)).toBe(true)
    const opened = await request(app).get(row.fileUrl)
    expect(opened.status).toBe(200)

    const rejected = await request(app)
      .post('/api/sys/attachments')
      .set(auth(token, demoId))
      .field('bizType', 'elder_file')
      .field('bizId', elderId)
      .attach('file', Buffer.from('MZ'), 'tool.exe')
    expect(rejected.status).toBe(400)

    const removed = await request(app)
      .delete(`/api/sys/attachments/${row.id}`)
      .set(auth(token, demoId))
      .send({ version: row.version })
    expect(removed.status).toBe(200)
    const again = await request(app)
      .get('/api/sys/attachments')
      .query({ bizType: 'elder_file', bizId: elderId, page: 1, pageSize: 20 })
      .set(auth(token, demoId))
    const left = (again.body.data as { list: { id: string }[] }).list
    expect(left.some((item) => item.id === row.id)).toBe(false)
  })
})
