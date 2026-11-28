import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../src/lib/errors.js'
import { inspectUpload, MAX_ATTACHMENT_BYTES } from '../src/services/attachment-file.js'
import { createStorage, type BlobStore } from '../src/services/storage.js'

const s3Config = {
  endpoint: 'http://127.0.0.1:9000',
  region: 'us-east-1',
  bucket: 'yanglao',
  accessKeyId: 'test-key',
  secretAccessKey: 'test-secret',
  publicBaseUrl: 'https://cdn.example.com/files/',
  forcePathStyle: true,
}

describe('attachment storage', () => {
  it('按配置选择本地或 S3', () => {
    const local = createStorage({ driver: 'local', uploadDir: os.tmpdir(), s3: s3Config })
    const remote = createStorage({ driver: 's3', uploadDir: os.tmpdir(), s3: s3Config }, {
      async put() {},
      async remove() {},
    })
    expect(local.driver).toBe('local')
    expect(remote.driver).toBe('s3')
  })

  it('本地写入后可以删除，重复删除不报错', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yanglao-upload-'))
    const local = createStorage({ driver: 'local', uploadDir: dir, s3: s3Config })
    const url = await local.put('9/202611/photo.jpg', Buffer.from('jpeg'), 'image/jpeg')
    expect(url).toBe('/uploads/9/202611/photo.jpg')
    const saved = await fs.readFile(path.join(dir, '9', '202611', 'photo.jpg'), 'utf8')
    expect(saved).toBe('jpeg')
    await local.remove('9/202611/photo.jpg')
    await expect(fs.access(path.join(dir, '9', '202611', 'photo.jpg'))).rejects.toThrow()
    await local.remove('9/202611/photo.jpg')
  })

  it('拒绝跳出上传目录的对象键', async () => {
    const local = createStorage({ driver: 'local', uploadDir: os.tmpdir(), s3: s3Config })
    await expect(local.put('../secret.txt', Buffer.from('x'), 'text/plain')).rejects.toBeInstanceOf(ApiError)
  })

  it('S3 驱动把对象交给存储并返回公开地址', async () => {
    const seen: string[] = []
    const blobs: BlobStore = {
      async put(object) {
        seen.push(`put:${object.key}:${object.contentType}:${object.body.toString()}`)
      },
      async remove(key) {
        seen.push(`remove:${key}`)
      },
    }
    const remote = createStorage({ driver: 's3', uploadDir: os.tmpdir(), s3: s3Config }, blobs)
    const url = await remote.put('9/202611/a.jpg', Buffer.from('img'), 'image/jpeg')
    expect(url).toBe('https://cdn.example.com/files/9/202611/a.jpg')
    await remote.remove('9/202611/a.jpg')
    expect(seen).toEqual([
      'put:9/202611/a.jpg:image/jpeg:img',
      'remove:9/202611/a.jpg',
    ])
  })
})

describe('attachment file rules', () => {
  it('图片和文档可以通过，类型不匹配或超限被拒绝', () => {
    expect(inspectUpload({ originalname: 'a.PNG', mimetype: 'image/png', size: 12 }).kind).toBe('image')
    expect(inspectUpload({ originalname: 'a.PNG', mimetype: 'image/png', size: 12 }).extension).toBe('.jpg')
    expect(inspectUpload({ originalname: '报告.pdf', mimetype: 'application/octet-stream', size: 20 }).mimeType).toBe('application/pdf')
    expect(inspectUpload({
      originalname: Buffer.from('报告.pdf', 'utf8').toString('latin1'),
      mimetype: 'application/pdf',
      size: 8,
    }).fileName).toBe('报告.pdf')
    expect(() => inspectUpload({ originalname: 'a.exe', mimetype: 'application/octet-stream', size: 4 })).toThrow('不支持的文件类型')
    expect(() => inspectUpload({ originalname: 'a.pdf', mimetype: 'image/png', size: 4 })).toThrow('不支持的文件类型')
    expect(() => inspectUpload({ originalname: 'a.pdf', mimetype: 'application/pdf', size: MAX_ATTACHMENT_BYTES + 1 })).toThrow('文件不能超过 20MB')
    expect(() => inspectUpload({ originalname: 'a.pdf', mimetype: 'application/pdf', size: 0 })).toThrow('请选择文件')
  })
})
