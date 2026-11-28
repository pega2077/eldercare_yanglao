import { Button, Upload, message } from 'antd'
import type { UploadProps } from 'antd'
import { apiUpload } from '../api'

export interface AttachmentRecord {
  id: string
  bizType: string
  bizId: string
  fileName: string
  fileUrl: string
  fileSize: string
  mimeType: string | null
  createdAt: string
  version: number
}

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif'
const FILE_ACCEPT = `${IMAGE_ACCEPT},.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip`

export function FileUpload({
  bizType,
  bizId,
  kind,
  onUploaded,
}: {
  bizType: string
  bizId: string
  kind: 'image' | 'file'
  onUploaded: (row: AttachmentRecord) => void
}) {
  const props: UploadProps = {
    accept: kind === 'image' ? IMAGE_ACCEPT : FILE_ACCEPT,
    multiple: kind === 'file',
    maxCount: kind === 'image' ? 1 : undefined,
    listType: kind === 'image' ? 'picture-card' : 'text',
    showUploadList: false,
    customRequest: async (options) => {
      if (typeof options.file === 'string' || !(options.file instanceof Blob)) {
        options.onError?.(new Error('请选择文件'))
        return
      }
      const form = new FormData()
      const filename = options.file instanceof File ? options.file.name : 'file'
      form.append('file', options.file, filename)
      form.append('bizType', bizType)
      form.append('bizId', bizId)
      try {
        const row = await apiUpload<AttachmentRecord>('/api/sys/attachments', form)
        options.onSuccess?.(row)
        onUploaded(row)
      } catch (error) {
        const failure = error instanceof Error ? error : new Error('上传失败')
        options.onError?.(failure)
        message.error(failure.message)
      }
    },
  }
  return (
    <Upload {...props}>
      {kind === 'image' ? '上传照片' : <Button>上传附件</Button>}
    </Upload>
  )
}
