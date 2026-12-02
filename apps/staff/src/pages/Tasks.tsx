import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, DatePicker, Form, Input, List, Select, Space, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { label, text, when } from '../display'

interface TaskRow {
  id: string
  scheduleDate: string
  status: string
  dueTime: string | null
  elderName: string
  elderId: string
  admissionId: string
  bedLabel: string | null
  itemName: string
  requirement: string | null
  shiftName: string | null
}

interface ElderOption { id: string; name: string; admissionId: string | null; bedLabel: string | null }
interface CareOption { id: string; name: string; chargeable: boolean }

export function Tasks() {
  const auth = useAuth()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [status, setStatus] = useState<string | undefined>('pending')
  const [scope, setScope] = useState<'mine' | 'team'>('mine')
  const [busy, setBusy] = useState<string | null>(null)
  const [executedAt, setExecutedAt] = useState<Dayjs | null>(null)
  const [remark, setRemark] = useState('')
  const [reason, setReason] = useState('')
  const query = useQuery({
    queryKey: ['staff-tasks', auth.orgId, date, status, scope],
    queryFn: () => apiGet<TaskRow[]>('/api/care/tasks', { date, status, scope }),
  })
  const elders = useQuery({
    queryKey: ['staff-elder-options', auth.orgId, params.get('elderId')],
    enabled: auth.can('care:service:create'),
    queryFn: () => apiGet<ElderOption[]>('/api/staff/elders', { keyword: '' }),
  })
  const items = useQuery({
    queryKey: ['staff-care-items', auth.orgId],
    enabled: auth.can('care:service:create'),
    queryFn: () => apiGet<CareOption[]>('/api/care/items/options'),
  })
  const rows = (query.data ?? []).filter((row) => !params.get('elderId') || row.elderId === params.get('elderId'))

  async function run(id: string, task: () => Promise<void>) {
    setBusy(id)
    try {
      await task()
      await client.invalidateQueries({ queryKey: ['staff-tasks'] })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '登记失败')
      if (isConflict(error)) await query.refetch()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <Typography.Title level={4}>护理登记</Typography.Title>
      {!auth.employeeId ? <Alert type="warning" showIcon message="当前账号未绑定员工，请联系管理员。" style={{ marginBottom: 12 }} /> : null}
      <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
        <DatePicker value={dayjs(date)} allowClear={false} style={{ width: '100%' }} onChange={(value) => value && setDate(value.format('YYYY-MM-DD'))} />
        <Select
          value={status}
          allowClear
          placeholder="状态"
          style={{ width: '100%' }}
          onChange={(value) => setStatus(value)}
          options={['pending', 'done', 'skipped', 'paused'].map((code) => ({ value: code, label: label('task_status', code) }))}
        />
        {auth.can('care:plan:view') ? (
          <Select value={scope} style={{ width: '100%' }} onChange={(value) => setScope(value)} options={[{ value: 'mine', label: '本人' }, { value: 'team', label: '班组' }]} />
        ) : null}
      </Space>
      <List
        loading={query.isLoading}
        dataSource={rows}
        locale={{ emptyText: '没有任务' }}
        renderItem={(row) => (
          <List.Item>
            <div style={{ width: '100%' }}>
              <div style={{ fontWeight: 600 }}>{row.elderName} · {row.itemName}</div>
              <div>{text(row.bedLabel)} · {text(row.shiftName)} · 应执行 {when(row.dueTime)}</div>
              <div>要求：{text(row.requirement)} · {label('task_status', row.status)}</div>
              {row.status === 'pending' && auth.can('care:task:execute') ? (
                <Space direction="vertical" style={{ width: '100%', marginTop: 8 }}>
                  <DatePicker showTime style={{ width: '100%' }} placeholder="实际执行时间，可补记" onChange={(value) => setExecutedAt(value)} />
                  <Input placeholder="备注" onChange={(event) => setRemark(event.target.value)} />
                  <Input placeholder="未执行原因" onChange={(event) => setReason(event.target.value)} />
                  <Space>
                    <Button type="primary" loading={busy === row.id} onClick={() => run(row.id, async () => {
                      await apiSend('post', `/api/care/tasks/${row.id}/complete`, { executedAt: executedAt?.toISOString(), remark: remark || undefined })
                      message.success('已完成')
                    })}>完成</Button>
                    <Button loading={busy === row.id} onClick={() => run(row.id, async () => {
                      if (!reason.trim()) { message.error('请填写未执行原因'); return }
                      await apiSend('post', `/api/care/tasks/${row.id}/skip`, { reason })
                      message.success('已跳过')
                    })}>未执行</Button>
                  </Space>
                </Space>
              ) : null}
            </div>
          </List.Item>
        )}
      />
      {auth.can('care:service:create') ? (
        <>
          <Typography.Title level={5}>计划外护理</Typography.Title>
          <Form
            layout="vertical"
            onFinish={async (values: { admissionId: string; careItemId: string; quantity: string; remark?: string }) => {
              try {
                await apiSend('post', '/api/care/service-records', values)
                message.success('已登记，费用按项目规则确认')
              } catch (error) {
                message.error(error instanceof Error ? error.message : '登记失败')
              }
            }}
          >
            <Form.Item name="admissionId" label="入住" rules={[{ required: true, message: '请选择老人' }]}>
              <Select options={(elders.data ?? []).filter((row) => row.admissionId).map((row) => ({ value: row.admissionId as string, label: `${row.name} ${row.bedLabel ?? ''}` }))} />
            </Form.Item>
            <Form.Item name="careItemId" label="项目" rules={[{ required: true, message: '请选择项目' }]}>
              <Select options={(items.data ?? []).map((row) => ({ value: row.id, label: `${row.name}${row.chargeable ? '（计费）' : ''}` }))} />
            </Form.Item>
            <Form.Item name="quantity" label="数量" rules={[{ required: true, message: '请填写数量' }]}><Input /></Form.Item>
            <Form.Item name="remark" label="备注"><Input /></Form.Item>
            <Button type="primary" htmlType="submit" block>登记</Button>
          </Form>
        </>
      ) : null}
    </div>
  )
}
