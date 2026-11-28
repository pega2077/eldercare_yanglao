import { attachmentBizLabel, ATTACHMENT_BIZ, type Page } from '@yanglao/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Image, Input, Popconfirm, Select, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import type { AttachmentRecord } from '../../components/FileUpload'
import { formatFileSize, showCell } from '../../components/display'
import { Perm } from '../../components/Perm'

export function Attachments() {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [bizType, setBizType] = useState<string | undefined>()
  const query = useQuery({
    queryKey: ['attachments', 'admin', page, keyword, bizType],
    queryFn: () => apiGet<Page<AttachmentRecord>>('/api/sys/attachments', {
      page,
      pageSize: 20,
      keyword: keyword || undefined,
      bizType,
    }),
  })
  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h2 style={{ margin: 0 }}>附件管理</h2>
        <Input
          placeholder="文件名"
          value={keyword}
          onChange={(event) => { setKeyword(event.target.value); setPage(1) }}
          style={{ width: 180 }}
          allowClear
        />
        <Select
          allowClear
          placeholder="业务类型"
          style={{ width: 160 }}
          value={bizType}
          onChange={(value) => { setBizType(value); setPage(1) }}
          options={[
            { value: ATTACHMENT_BIZ.elderPhoto, label: attachmentBizLabel(ATTACHMENT_BIZ.elderPhoto) },
            { value: ATTACHMENT_BIZ.elderFile, label: attachmentBizLabel(ATTACHMENT_BIZ.elderFile) },
          ]}
        />
      </Space>
      <Table
        rowKey="id"
        loading={query.isLoading}
        dataSource={query.data?.list ?? []}
        pagination={{ current: page, pageSize: 20, total: query.data?.total ?? 0, onChange: setPage }}
        columns={[
          { title: '文件名', dataIndex: 'fileName' },
          { title: '业务类型', dataIndex: 'bizType', render: (value: string) => attachmentBizLabel(value) },
          { title: '大小', dataIndex: 'fileSize', render: (value: string) => formatFileSize(value) },
          { title: '上传时间', dataIndex: 'createdAt', render: (value: string) => showCell(value, { kind: 'datetime' }) },
          {
            title: '文件',
            dataIndex: 'fileUrl',
            render: (value: string, row) => row.mimeType?.startsWith('image/')
              ? <Image src={value} width={48} />
              : <a href={value} target="_blank" rel="noreferrer">打开</a>,
          },
          {
            title: '操作',
            dataIndex: 'id',
            render: (_value, row) => (
              <Perm code="sys:attachment:delete">
                <Popconfirm
                  title="确定删除该附件？"
                  onConfirm={async () => {
                    try {
                      await apiSend('delete', `/api/sys/attachments/${row.id}`, { version: row.version })
                      message.success('已删除')
                      await client.invalidateQueries({ queryKey: ['attachments'] })
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '删除失败')
                    }
                  }}
                >
                  <Button size="small" danger>删除</Button>
                </Popconfirm>
              </Perm>
            ),
          },
        ]}
      />
    </div>
  )
}
