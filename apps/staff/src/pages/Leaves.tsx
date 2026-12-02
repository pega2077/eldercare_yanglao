import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, List, Switch, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useSearchParams } from 'react-router-dom'
import { apiGet, apiSend } from '../api'
import { useAuth } from '../auth'
import { text, when } from '../display'

interface LeaveRow {
  id: string
  elderName: string
  admissionId: string
  bedLabel: string | null
  status: string
  startAt: string
  expectedReturnAt: string | null
  actualReturnAt: string | null
  keepBed: boolean
  reason: string | null
}

export function Leaves() {
  const auth = useAuth()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const list = useQuery({ queryKey: ['staff-leaves', auth.orgId], queryFn: () => apiGet<LeaveRow[]>('/api/care/leaves') })
  return (
    <div>
      <Typography.Title level={4}>请假返院</Typography.Title>
      {auth.can('care:leave:create') ? (
        <Form
          layout="vertical"
          initialValues={{ admissionId: params.get('admissionId') ?? undefined, keepBed: true }}
          onFinish={async (values: { admissionId: string; startAt: Dayjs; expectedReturnAt?: Dayjs; keepBed?: boolean; reason?: string }) => {
            try {
              await apiSend('post', '/api/care/leaves', {
                admissionId: values.admissionId,
                startAt: values.startAt.toISOString(),
                expectedReturnAt: values.expectedReturnAt?.toISOString(),
                keepBed: values.keepBed,
                reason: values.reason,
              })
              message.success('已登记请假')
              await client.invalidateQueries({ queryKey: ['staff-leaves'] })
            } catch (error) {
              message.error(error instanceof Error ? error.message : '登记失败')
            }
          }}
        >
          <Form.Item name="admissionId" label="入住编号" rules={[{ required: true, message: '请从老人摘要带入入住' }]}><Input /></Form.Item>
          <Form.Item name="startAt" label="离院时间" rules={[{ required: true, message: '请选择离院时间' }]}><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="expectedReturnAt" label="预计返院"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="keepBed" label="保床" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="reason" label="原因"><Input /></Form.Item>
          <Button type="primary" htmlType="submit" block>提交请假</Button>
        </Form>
      ) : null}
      <List
        style={{ marginTop: 16 }}
        loading={list.isLoading}
        dataSource={list.data ?? []}
        renderItem={(row) => (
          <List.Item actions={row.status === 'away' && auth.can('care:leave:edit') ? [
            <ReturnButton key="return" id={row.id} onDone={() => list.refetch()} />,
          ] : undefined}>
            <List.Item.Meta
              title={`${row.elderName} · ${text(row.bedLabel)}`}
              description={`离院 ${when(row.startAt)} · 预计返院 ${when(row.expectedReturnAt)} · 实际 ${when(row.actualReturnAt)} · ${row.keepBed ? '保床' : '不保床'} · ${text(row.reason)}`}
            />
          </List.Item>
        )}
      />
    </div>
  )
}

function ReturnButton({ id, onDone }: { id: string; onDone: () => Promise<unknown> }) {
  return (
    <DatePicker
      showTime
      placeholder="实际返院"
      onChange={async (value) => {
        if (!value) return
        try {
          await apiSend('post', `/api/care/leaves/${id}/return`, { actualReturnAt: value.toISOString() })
          message.success('已返院，后续任务已恢复')
          await onDone()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '返院失败')
        }
      }}
    />
  )
}
