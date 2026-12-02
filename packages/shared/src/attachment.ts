export const ATTACHMENT_BIZ = {
  elderPhoto: 'elder_photo',
  elderFile: 'elder_file',
  aeEvent: 'ae_event',
} as const

export const ATTACHMENT_BIZ_TYPES = [ATTACHMENT_BIZ.elderPhoto, ATTACHMENT_BIZ.elderFile, ATTACHMENT_BIZ.aeEvent] as const

export type AttachmentBizType = (typeof ATTACHMENT_BIZ_TYPES)[number]

const LABELS: Record<AttachmentBizType, string> = {
  elder_photo: '老人照片',
  elder_file: '老人附件',
  ae_event: '事件照片',
}

export function attachmentBizLabel(code: string): string {
  if (code === ATTACHMENT_BIZ.elderPhoto || code === ATTACHMENT_BIZ.elderFile || code === ATTACHMENT_BIZ.aeEvent) return LABELS[code]
  return '其他'
}
