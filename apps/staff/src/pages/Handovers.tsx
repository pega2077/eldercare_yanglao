import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Checkbox, DatePicker, Form, Input, List, Select, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { useState } from 'react'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { dayText, text, when } from '../display'

interface Suggestion {
  itemType: string
  bizId: string
  content: string
}
interface Named { id: string; name: string }
interface Shift { id: string; name: string }
interface Suggestions {
  tasks: Suggestion[]
  events: Suggestion[]
  leaves: Suggestion[]
  shifts: Shift[]
  employees: Named[]
}
interface HandoverRow {
  id: string
  shiftDate: string
  status: string
  summary: string | null
  toEmployeeId: string | null
  fromEmployeeId: string
  confirmedAt: string | null
  items: { content: string | null }[]
}

export function Handovers() {
  const auth = useAuth()
  const client = useQueryClient()
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const suggestions = useQuery({
    queryKey: ['staff-handover-suggestions', auth.orgId, date],
    enabled: auth.can('care:handover:create'),
    queryFn: () => apiGet<Suggestions>('/api/care/handovers/suggestions', { shiftDate: date }),
  })
  const list = useQuery({
    queryKey: ['staff-handovers', auth.orgId],
    queryFn: () => apiGet<HandoverRow[]>('/api/care/handovers'),
  })
  const options = [...(suggestions.data?.tasks ?? []), ...(suggestions.data?.events ?? []), ...(suggestions.data?.leaves ?? [])]
  return (
    <div>
      <Typography.Title level={4}>交接班</Typography.Title>
      {!auth.employeeId ? <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="确认交接需要绑定员工。" /> : null}
      {auth.can('care:handover:create') ? (
        <Form
          layout="vertical"
          onFinish={async (values: { fromShiftId: string; toShiftId: string; toEmployeeId: string; summary?: string }) => {
            setBusy(true)
            try {
              const items = options.filter((item) => picked.includes(`${item.itemType}:${item.bizId}`))
              await apiSend('post', '/api/care/handovers', {
                shiftDate: date,
                fromShiftId: values.fromShiftId,
                toShiftId: values.toShiftId,
                fromEmployeeId: auth.employeeId,
                toEmployeeId: values.toEmployeeId,
                summary: values.summary,
                items: items.map((item) => ({ itemType: item.itemType, bizId: item.bizId, content: item.content })),
              })
              message.success('已提交交接，关联事项状态不变')
              setPicked([])
              await client.invalidateQueries({ queryKey: ['staff-handovers'] })
            } catch (error) {
              message.error(error instanceof Error ? error.message : '提交失败')
            } finally {
              setBusy(false)
            }
          }}
        >
          <DatePicker value={dayjs(date)} allowClear={false} style={{ width: '100%', marginBottom: 12 }} onChange={(value: Dayjs | null) => value && setDate(value.format('YYYY-MM-DD'))} />
          <Checkbox.Group style={{ width: '100%' }} value={picked} onChange={(value) => setPicked(value.map(String))}>
            <List
              dataSource={options}
              locale={{ emptyText: '没有可带入事项' }}
              renderItem={(item) => (
                <List.Item>
                  <Checkbox value={`${item.itemType}:${item.bizId}`}>{item.content}</Checkbox>
                </List.Item>
              )}
            />
          </Checkbox.Group>
          <Form.Item name="fromShiftId" label="交班班次" rules={[{ required: true, message: '请选择交班班次' }]}>
            <Select options={(suggestions.data?.shifts ?? []).map((row) => ({ value: row.id, label: row.name }))} />
          </Form.Item>
          <Form.Item name="toShiftId" label="接班班次" rules={[{ required: true, message: '请选择接班班次' }]}>
            <Select options={(suggestions.data?.shifts ?? []).map((row) => ({ value: row.id, label: row.name }))} />
          </Form.Item>
          <Form.Item name="toEmployeeId" label="接班人" rules={[{ required: true, message: '请选择接班人' }]}>
            <Select options={(suggestions.data?.employees ?? []).map((row) => ({ value: row.id, label: row.name }))} />
          </Form.Item>
          <Form.Item name="summary" label="说明"><Input.TextArea rows={3} /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={busy} disabled={!auth.employeeId}>提交交接</Button>
        </Form>
      ) : null}
      <Typography.Title level={5}>交接记录</Typography.Title>
      <List
        loading={list.isLoading}
        dataSource={list.data ?? []}
        renderItem={(row) => (
          <List.Item actions={row.status === 'draft' && row.toEmployeeId === auth.employeeId && auth.can('care:handover:edit') ? [
            <Button key="confirm" onClick={async () => {
              try {
                await apiSend('post', `/api/care/handovers/${row.id}/confirm`)
                message.success('已确认，关联事项状态不变')
                await list.refetch()
              } catch (error) {
                message.error(error instanceof Error ? error.message : '确认失败')
                if (isConflict(error)) await list.refetch()
              }
            }}>确认接班</Button>,
          ] : undefined}>
            <List.Item.Meta title={`${dayText(row.shiftDate)} ${row.status === 'confirmed' ? '已确认' : '待确认'}`} description={`${text(row.summary)} · 确认时间 ${when(row.confirmedAt)}`} />
          </List.Item>
        )}
      />
    </div>
  )
}
