import path from 'node:path'
import { ApiError } from '../lib/errors.js'

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

const GENERIC_MIME = new Set(['', 'application/octet-stream'])

const TYPES: Record<string, { kind: 'image' | 'file'; mimes: string[] }> = {
  '.jpg': { kind: 'image', mimes: ['image/jpeg'] },
  '.jpeg': { kind: 'image', mimes: ['image/jpeg'] },
  '.png': { kind: 'image', mimes: ['image/png'] },
  '.webp': { kind: 'image', mimes: ['image/webp'] },
  '.gif': { kind: 'image', mimes: ['image/gif'] },
  '.pdf': { kind: 'file', mimes: ['application/pdf'] },
  '.doc': { kind: 'file', mimes: ['application/msword'] },
  '.docx': { kind: 'file', mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'] },
  '.xls': { kind: 'file', mimes: ['application/vnd.ms-excel'] },
  '.xlsx': { kind: 'file', mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] },
  '.txt': { kind: 'file', mimes: ['text/plain'] },
  '.zip': { kind: 'file', mimes: ['application/zip', 'application/x-zip-compressed'] },
}

export interface InspectedUpload {
  kind: 'image' | 'file'
  extension: string
  mimeType: string
  fileName: string
}

function decodeFileName(name: string): string {
  const decoded = Buffer.from(name, 'latin1').toString('utf8')
  return decoded.includes('\uFFFD') ? name : decoded
}

export function inspectUpload(file: { originalname: string; mimetype: string; size: number }): InspectedUpload {
  if (file.size <= 0) throw new ApiError(400, '请选择文件')
  if (file.size > MAX_ATTACHMENT_BYTES) throw new ApiError(400, '文件不能超过 20MB')
  const fileName = path.basename(decodeFileName(file.originalname)).trim()
  if (!fileName || fileName.length > 200) throw new ApiError(400, '文件名不正确')
  const spec = TYPES[path.extname(fileName).toLowerCase()]
  if (!spec) throw new ApiError(400, '不支持的文件类型')
  const mime = file.mimetype.toLowerCase()
  if (!GENERIC_MIME.has(mime) && !spec.mimes.includes(mime)) throw new ApiError(400, '不支持的文件类型')
  if (spec.kind === 'image') return { kind: 'image', extension: '.jpg', mimeType: 'image/jpeg', fileName }
  return { kind: 'file', extension: path.extname(fileName).toLowerCase(), mimeType: spec.mimes[0] ?? 'application/octet-stream', fileName }
}
