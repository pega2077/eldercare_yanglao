import { useQuery } from '@tanstack/react-query'
import { Button, DatePicker, Input, Space, Table } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'
import { Perm } from '../../components/Perm'

interface LogRow {
  id: string
  module: string
  action: string
  summary: string | null
  reason: string | null
  createdAt: string
}

export function Logs() {
  const [page, setPage] = useState(1)
  const [module, setModule] = useState('')
  const [from, setFrom] = useState<Dayjs | null>(null)
  const [to, setTo] = useState<Dayjs | null>(null)
  const [reason, setReason] = useState('')
  const [open, setOpen] = useState(false)
  const query = useQuery({
    queryKey: ['logs', page, module, from?.format('YYYY-MM-DD'), to?.format('YYYY-MM-DD')],
    queryFn: () => apiGet<{ list: LogRow[]; total: number }>('/api/sys/logs', {
      page,
      pageSize: 20,
      module: module || undefined,
      from: from ? from.startOf('day').toISOString() : undefined,
      to: to ? to.endOf('day').toISOString() : undefined,
    }),
  })
  const columns = [
    { title: '模块', dataIndex: 'module' },
    { title: '动作', dataIndex: 'action' },
    { title: '摘要', dataIndex: 'summary' },
    { title: '原因', dataIndex: 'reason' },
    { title: '时间', dataIndex: 'createdAt', render: (value: string) => showCell(value, { kind: 'datetime' }) },
  ]
  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h2 style={{ margin: 0 }}>操作日志</h2>
        <Input placeholder="模块" value={module} onChange={(event) => { setModule(event.target.value); setPage(1) }} style={{ width: 140 }} />
        <DatePicker placeholder="开始日期" value={from} onChange={(value) => { setFrom(value); setPage(1) }} />
        <DatePicker placeholder="结束日期" value={to} onChange={(value) => { setTo(value); setPage(1) }} />
        <Perm code="sys:log:view">
          <Button onClick={() => setOpen(true)}>导出</Button>
        </Perm>
      </Space>
      <Table rowKey="id" loading={query.isLoading} dataSource={query.data?.list ?? []} columns={columns} pagination={{ current: page, pageSize: 20, total: query.data?.total ?? 0, onChange: setPage }} />
      {open ? (
        <div style={{ marginTop: 12 }}>
          <Input placeholder="导出原因" value={reason} onChange={(event) => setReason(event.target.value)} style={{ width: 240, marginRight: 8 }} />
          <Button type="primary" onClick={async () => {
            await apiSend('post', '/api/sys/exports', { module: 'sys', reason, code: 'sys:log:view' })
            const header = columns.map((column) => column.title).join(',')
            const body = (query.data?.list ?? []).map((row) => columns.map((column) => {
              const text = column.dataIndex === 'createdAt' ? showCell(row.createdAt, { kind: 'datetime' }) : String(row[column.dataIndex as keyof LogRow] ?? '')
              return `"${text.replace(/"/g, '""')}"`
            }).join(','))
            const blob = new Blob([`\uFEFF${[header, ...body].join('\n')}`], { type: 'text/csv;charset=utf-8' })
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = '操作日志.csv'
            link.click()
            URL.revokeObjectURL(url)
            setOpen(false)
          }}>确认导出</Button>
        </div>
      ) : null}
    </div>
  )
}
