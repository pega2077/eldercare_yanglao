import { ATTACHMENT_BIZ, ATTACHMENT_BIZ_TYPES, type AttachmentBizType } from '@yanglao/shared'
import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { actor, hasPerm } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { getDb, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { inspectUpload } from './attachment-file.js'
import { auditLog } from './audit.js'
import { storage } from './storage.js'

const ACCESS: Record<AttachmentBizType, { view: string; edit: string }> = {
  elder_photo: { view: 'eld:profile:view', edit: 'eld:profile:edit' },
  elder_file: { view: 'eld:profile:view', edit: 'eld:profile:edit' },
  ae_event: { view: 'ae:event:view', edit: 'ae:event:edit' },
}

function canUpload(bizType: AttachmentBizType): boolean {
  if (bizType === ATTACHMENT_BIZ.aeEvent) return hasPerm('ae:event:edit') || hasPerm('ae:event:create')
  return hasPerm(ACCESS[bizType].edit)
}

function asBiz(value: string): AttachmentBizType {
  if ((ATTACHMENT_BIZ_TYPES as readonly string[]).includes(value)) return value as AttachmentBizType
  throw new ApiError(400, '不支持的业务类型')
}

function objectKey(orgId: bigint, extension: string): string {
  const month = new Date().toISOString().slice(0, 7).replace('-', '')
  return `${orgId}/${month}/${randomUUID()}${extension}`
}

async function discardTemp(filePath: string): Promise<void> {
  await fs.unlink(filePath).catch(() => undefined)
}

export async function listAttachments(query: {
  page: number
  pageSize: number
  keyword?: string
  bizType?: string
  bizId?: string
}) {
  const scoped = Boolean(query.bizType && query.bizId)
  if (scoped) {
    const access = ACCESS[asBiz(query.bizType ?? '')]
    if (!hasPerm(access.view) && !hasPerm('sys:attachment:view')) throw new ApiError(403, '没有权限')
  } else if (!hasPerm('sys:attachment:view')) {
    throw new ApiError(403, '没有权限')
  }
  const keyword = query.keyword?.trim()
  const where = {
    orgId: actor().orgId,
    deleted: false,
    ...(query.bizType ? { bizType: query.bizType } : {}),
    ...(query.bizId ? { bizId: BigInt(query.bizId) } : {}),
    ...(keyword ? { fileName: { contains: keyword } } : {}),
  }
  const db = getDb()
  const [total, rows] = await Promise.all([
    db.sysAttachment.count({ where }),
    db.sysAttachment.findMany({
      where,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      orderBy: { id: 'desc' },
    }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list: rows }
}

export async function createAttachment(
  file: { path: string; originalname: string; mimetype: string; size: number },
  input: { bizType: string; bizId: string },
) {
  await assertOrgWritable()
  const bizType = asBiz(input.bizType)
  if (!canUpload(bizType)) throw new ApiError(403, '没有权限')
  const bizId = BigInt(input.bizId)
  let inspected
  try {
    inspected = inspectUpload(file)
  } catch (error) {
    await discardTemp(file.path)
    throw error
  }
  if (bizType === ATTACHMENT_BIZ.aeEvent) {
    const event = await getDb().aeEvent.findFirst({ where: { id: bizId, orgId: actor().orgId, deleted: false } })
    if (!event) {
      await discardTemp(file.path)
      throw new ApiError(400, '事件不存在')
    }
  } else {
    const elder = await getDb().eldElder.findFirst({ where: { id: bizId, orgId: actor().orgId, deleted: false } })
    if (!elder) {
      await discardTemp(file.path)
      throw new ApiError(400, '老人档案不存在')
    }
  }
  let body: Buffer
  try {
    const source = await fs.readFile(file.path)
    body = inspected.kind === 'image'
      ? await sharp(source).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()
      : source
  } catch {
    await discardTemp(file.path)
    throw new ApiError(400, inspected.kind === 'image' ? '图片无法处理' : '文件无法读取')
  }
  await discardTemp(file.path)
  const key = objectKey(actor().orgId, inspected.extension)
  const fileUrl = await storage.put(key, body, inspected.mimeType)
  if (fileUrl.length > 500) {
    await storage.remove(key).catch(() => undefined)
    throw new ApiError(400, '文件地址过长')
  }
  const saved = await transaction(async (db) => {
    const previous = bizType === ATTACHMENT_BIZ.elderPhoto
      ? await db.sysAttachment.findMany({
        where: { orgId: actor().orgId, bizType, bizId, deleted: false },
      })
      : []
    if (previous.length > 0) {
      await db.sysAttachment.updateMany({
        where: { id: { in: previous.map((item) => item.id) }, deleted: false },
        data: { deleted: true, updatedBy: actor().userId, version: { increment: 1 } },
      })
    }
    const row = await db.sysAttachment.create({
      data: {
        orgId: actor().orgId,
        bizType,
        bizId,
        fileName: inspected.fileName,
        fileUrl,
        fileSize: BigInt(body.length),
        mimeType: inspected.mimeType,
        storage: storage.driver,
        objectKey: key,
        createdBy: actor().userId,
      },
    })
    if (bizType === ATTACHMENT_BIZ.elderPhoto) {
      const updated = await db.eldElder.updateMany({
        where: { id: bizId, orgId: actor().orgId, deleted: false },
        data: { photoUrl: fileUrl, updatedBy: actor().userId, version: { increment: 1 } },
      })
      if (updated.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
    }
    return { row, previous }
  }).catch(async (error: unknown) => {
    await storage.remove(key).catch(() => undefined)
    throw error
  })
  for (const item of saved.previous) {
    if (!item.objectKey) continue
    try {
      await storage.remove(item.objectKey)
    } catch (error) {
      console.error(error)
    }
  }
  await auditLog({ module: 'sys', action: 'create', bizType, bizId, summary: inspected.fileName })
  return saved.row
}

export async function deleteAttachment(id: bigint, version: number) {
  await assertOrgWritable()
  const row = await getDb().sysAttachment.findFirst({ where: { id, orgId: actor().orgId, deleted: false } })
  if (!row) throw new ApiError(404, '附件不存在')
  if (row.version !== version) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  const access = (ATTACHMENT_BIZ_TYPES as readonly string[]).includes(row.bizType)
    ? ACCESS[row.bizType as AttachmentBizType]
    : null
  if (!hasPerm('sys:attachment:delete') && !(access && hasPerm(access.edit))) throw new ApiError(403, '没有权限')
  if (row.objectKey) {
    try {
      await storage.remove(row.objectKey)
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(400, '文件删除失败')
    }
  }
  const result = await getDb().sysAttachment.updateMany({
    where: { id, orgId: actor().orgId, version, deleted: false },
    data: { deleted: true, updatedBy: actor().userId, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
  if (row.bizType === ATTACHMENT_BIZ.elderPhoto) {
    await getDb().eldElder.updateMany({
      where: { id: row.bizId, orgId: actor().orgId, deleted: false, photoUrl: row.fileUrl },
      data: { photoUrl: null, updatedBy: actor().userId, version: { increment: 1 } },
    })
  }
  await auditLog({ module: 'sys', action: 'delete', bizType: row.bizType, bizId: row.bizId, summary: row.fileName })
  return true
}
