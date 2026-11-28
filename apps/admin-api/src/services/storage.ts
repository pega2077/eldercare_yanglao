import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import fs from 'node:fs/promises'
import path from 'node:path'
import { env } from '../config/env.js'
import { ApiError } from '../lib/errors.js'

export interface StoredObject {
  key: string
  body: Buffer
  contentType: string
}

export interface BlobStore {
  put(object: StoredObject): Promise<void>
  remove(key: string): Promise<void>
}

export interface StorageConfig {
  driver: 'local' | 's3'
  uploadDir: string
  s3: {
    endpoint?: string
    region?: string
    bucket?: string
    accessKeyId?: string
    secretAccessKey?: string
    publicBaseUrl?: string
    forcePathStyle: boolean
  }
}

export interface ObjectStorage {
  readonly driver: 'local' | 's3'
  put(key: string, body: Buffer, contentType: string): Promise<string>
  remove(key: string): Promise<void>
}

function assertKey(key: string): void {
  if (!key || key.startsWith('/') || key.includes('\\') || key.split('/').some((part) => part === '' || part === '.' || part === '..')) {
    throw new ApiError(400, '文件路径不正确')
  }
}

function localFile(uploadDir: string, key: string): string {
  assertKey(key)
  const root = path.resolve(uploadDir)
  const full = path.resolve(root, ...key.split('/'))
  if (full !== root && !full.startsWith(root + path.sep)) throw new ApiError(400, '文件路径不正确')
  return full
}

export function createLocalStorage(uploadDir: string): ObjectStorage {
  return {
    driver: 'local',
    async put(key, body) {
      const full = localFile(uploadDir, key)
      await fs.mkdir(path.dirname(full), { recursive: true })
      await fs.writeFile(full, body)
      return `/uploads/${key}`
    },
    async remove(key) {
      const full = localFile(uploadDir, key)
      await fs.unlink(full).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error
      })
    },
  }
}

export function createS3Storage(config: StorageConfig['s3'], blobs: BlobStore): ObjectStorage {
  const base = (config.publicBaseUrl ?? '').replace(/\/$/, '')
  if (!base) throw new ApiError(500, '未配置文件访问地址')
  return {
    driver: 's3',
    async put(key, body, contentType) {
      assertKey(key)
      await blobs.put({ key, body, contentType })
      return `${base}/${key}`
    },
    async remove(key) {
      assertKey(key)
      await blobs.remove(key)
    },
  }
}

export function createS3BlobStore(config: StorageConfig['s3']): BlobStore {
  if (!config.endpoint || !config.region || !config.bucket || !config.accessKeyId || !config.secretAccessKey) {
    throw new ApiError(500, '对象存储未配置完整')
  }
  const bucket = config.bucket
  const client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  })
  return {
    async put(object) {
      await client.send(new PutObjectCommand({
        Bucket: bucket,
        Key: object.key,
        Body: object.body,
        ContentType: object.contentType,
      }))
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
    },
  }
}

export function createStorage(config: StorageConfig, blobs?: BlobStore): ObjectStorage {
  if (config.driver === 'local') return createLocalStorage(config.uploadDir)
  return createS3Storage(config.s3, blobs ?? createS3BlobStore(config.s3))
}

export const storage = createStorage({
  driver: env.STORAGE_DRIVER,
  uploadDir: env.UPLOAD_DIR,
  s3: {
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    publicBaseUrl: env.S3_PUBLIC_BASE_URL,
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  },
})
