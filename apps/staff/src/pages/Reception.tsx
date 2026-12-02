import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, List, Radio, Select, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { Link } from 'react-router-dom'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { dayText, label, text, when } from '../display'

interface Page<T> { list: T[] }
interface Visit { id: string; version: number; visitorName: string; status: string; arriveAt: string; leaveAt: string | null }
interface Appt { id: string; version: number; visitorName: string; status: string; apptDate: string; apptType: string }
interface Consult { id: string; version: number; consultantName: string; elderName: string | null; consultNo: string }
interface Reservation { id: string; reservationNo: string; elderName: string | null; status: string }
interface ScaleItem { itemNo: string; title: string; options: unknown }
interface Scale { id: string; name: string; items: ScaleItem[] }
interface ElderOption { id: string; name: string }

const pageQuery = { page: 1, pageSize: 20 }

function optionsOf(value: unknown): { value: string; label: string }[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as { value?: unknown; label?: unknown }
    const key = String(row.value ?? row.label ?? '')
    if (!key) return []
    return [{ value: key, label: String(row.label ?? row.value) }]
  })
}

export function Reception() {
  const auth = useAuth()
  const client = useQueryClient()
  const visits = useQuery({ queryKey: ['staff-visits', auth.orgId], enabled: auth.can('rcp:visit:view'), queryFn: () => apiGet<Page<Visit>>('/api/rcp/visits', pageQuery) })
  const appts = useQuery({ queryKey: ['staff-appts', auth.orgId], enabled: auth.can('rcp:appt:view'), queryFn: () => apiGet<Page<Appt>>('/api/rcp/appointments', pageQuery) })
  const consults = useQuery({ queryKey: ['staff-consults', auth.orgId], enabled: auth.can('rcp:consult:view'), queryFn: () => apiGet<Page<Consult>>('/api/rcp/consultations', pageQuery) })
  const reservations = useQuery({ queryKey: ['staff-reservations', auth.orgId], enabled: auth.can('chk:reservation:view'), queryFn: () => apiGet<Page<Reservation>>('/api/chk/reservations', pageQuery) })
  const scales = useQuery({ queryKey: ['staff-scales', auth.orgId], enabled: auth.can('chk:assess:view'), queryFn: () => apiGet<Scale[]>('/api/chk/scales') })
  const elders = useQuery({ queryKey: ['staff-elder-options', auth.orgId], enabled: auth.can('chk:assess:create'), queryFn: () => apiGet<ElderOption[]>('/api/staff/elders') })

  async function refresh(key: string) {
    await client.invalidateQueries({ queryKey: [key] })
  }

  return (
    <div>
      <Typography.Title level={4}>接待与入住</Typography.Title>
      {auth.can('bed:board:view') ? <p><Link to="/beds">查看空床</Link></p> : null}
      {auth.can('rcp:visit:view') ? (
        <>
          <Typography.Title level={5}>来访</Typography.Title>
          {auth.can('rcp:visit:create') ? (
            <Form layout="vertical" onFinish={async (values: { visitorName: string; arriveAt: Dayjs; purpose?: string }) => {
              try {
                await apiSend('post', '/api/rcp/visits', { visitorName: values.visitorName, arriveAt: values.arriveAt.toISOString(), purpose: values.purpose })
                message.success('已登记到达')
                await refresh('staff-visits')
              } catch (error) {
                message.error(error instanceof Error ? error.message : '登记失败')
              }
            }}>
              <Form.Item name="visitorName" label="访客" rules={[{ required: true, message: '请填写访客' }]}><Input /></Form.Item>
              <Form.Item name="arriveAt" label="到达时间" rules={[{ required: true, message: '请选择到达时间' }]}><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="purpose" label="事由"><Input /></Form.Item>
              <Button type="primary" htmlType="submit" block>登记到达</Button>
            </Form>
          ) : null}
          <List dataSource={visits.data?.list ?? []} renderItem={(row) => (
            <List.Item>
              <div style={{ width: '100%' }}>
                <div>{row.visitorName} · {label('visit_status', row.status)} · 到达 {when(row.arriveAt)} · 离开 {when(row.leaveAt)}</div>
                {auth.can('rcp:visit:edit') && !row.leaveAt ? (
                  <DatePicker showTime placeholder="离开时间" style={{ marginTop: 8 }} onChange={async (value) => {
                    if (!value) return
                    try {
                      await apiSend('patch', `/api/rcp/visits/${row.id}`, { version: row.version, leaveAt: value.toISOString() })
                      message.success('已登记离开')
                      await refresh('staff-visits')
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '登记失败')
                      if (isConflict(error)) await visits.refetch()
                    }
                  }} />
                ) : null}
              </div>
            </List.Item>
          )} />
        </>
      ) : null}
      {auth.can('rcp:appt:view') ? (
        <>
          <Typography.Title level={5}>参观预约</Typography.Title>
          <List dataSource={appts.data?.list ?? []} renderItem={(row) => (
            <List.Item>
              <div style={{ width: '100%' }}>
                <div>{row.visitorName} · {dayText(row.apptDate)} · {label('appt_status', row.status)}</div>
                {auth.can('rcp:appt:edit') ? (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                    {row.status === 'pending' ? <Button onClick={() => patchAppt(row, 'confirmed', refresh)}>确认</Button> : null}
                    <Button onClick={() => apiSend('post', `/api/rcp/appointments/${row.id}/arrive`).then(() => { message.success('已到访'); return refresh('staff-appts') }).catch((error: Error) => message.error(error.message))}>到访</Button>
                    <Button onClick={() => patchAppt(row, 'cancelled', refresh)}>取消</Button>
                    <Button onClick={() => patchAppt(row, 'no_show', refresh)}>爽约</Button>
                    {auth.can('bed:board:view') ? <Link to="/beds">空床</Link> : null}
                  </div>
                ) : null}
              </div>
            </List.Item>
          )} />
        </>
      ) : null}
      {auth.can('rcp:consult:view') ? (
        <>
          <Typography.Title level={5}>咨询</Typography.Title>
          {auth.can('rcp:consult:create') ? (
            <Form layout="vertical" onFinish={async (values: { consultantName: string; phone?: string; elderName?: string }) => {
              try {
                await apiSend('post', '/api/rcp/consultations', values)
                message.success('已登记咨询')
                await refresh('staff-consults')
              } catch (error) {
                message.error(error instanceof Error ? error.message : '登记失败')
              }
            }}>
              <Form.Item name="consultantName" label="咨询人" rules={[{ required: true, message: '请填写咨询人' }]}><Input /></Form.Item>
              <Form.Item name="phone" label="电话"><Input /></Form.Item>
              <Form.Item name="elderName" label="老人"><Input /></Form.Item>
              <Button type="primary" htmlType="submit" block>登记咨询</Button>
            </Form>
          ) : null}
          <List dataSource={consults.data?.list ?? []} renderItem={(row) => (
            <List.Item actions={auth.can('rcp:consult:edit') ? [
              <Button key="to" onClick={async () => {
                try {
                  await apiSend('post', `/api/rcp/consultations/${row.id}/to-reservation`)
                  message.success('已转入住预约')
                  await refresh('staff-reservations')
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '转换失败')
                }
              }}>转入住预约</Button>,
            ] : undefined}>
              <List.Item.Meta title={row.consultNo} description={`${row.consultantName} · ${text(row.elderName)}`} />
            </List.Item>
          )} />
        </>
      ) : null}
      {auth.can('chk:reservation:view') ? (
        <>
          <Typography.Title level={5}>入住进度</Typography.Title>
          <List dataSource={reservations.data?.list ?? []} renderItem={(row) => (
            <List.Item>{row.reservationNo} · {text(row.elderName)} · {label('reservation_status', row.status)}</List.Item>
          )} />
        </>
      ) : null}
      {auth.can('chk:assess:view') ? (
        <>
          <Typography.Title level={5}>准入评估</Typography.Title>
          {auth.can('chk:assess:create') ? (
            <Form layout="vertical" onFinish={async (values: { elderId: string; scaleId: string; answers?: Record<string, string> }) => {
              const scale = (scales.data ?? []).find((item) => item.id === values.scaleId)
              const answers = values.answers ?? {}
              const missing = (scale?.items ?? []).filter((item) => !answers[item.itemNo])
              if (missing.length > 0) { message.error('还有未答题目'); return }
              try {
                const created = await apiSend<{ id: string }>('post', '/api/chk/assessments', { elderId: values.elderId, scaleId: values.scaleId, answers })
                if (auth.can('chk:assess:edit')) await apiSend('post', `/api/chk/assessments/${created.id}/confirm`)
                message.success(auth.can('chk:assess:edit') ? '评估已确认' : '评估已保存')
              } catch (error) {
                message.error(error instanceof Error ? error.message : '提交失败')
              }
            }}>
              <Form.Item name="elderId" label="老人" rules={[{ required: true, message: '请选择老人' }]}>
                <Select options={(elders.data ?? []).map((row) => ({ value: row.id, label: row.name }))} />
              </Form.Item>
              <Form.Item name="scaleId" label="量表" rules={[{ required: true, message: '请选择量表' }]}>
                <Select options={(scales.data ?? []).map((row) => ({ value: row.id, label: row.name }))} />
              </Form.Item>
              <Form.Item shouldUpdate>{(form) => {
                const scale = (scales.data ?? []).find((item) => item.id === form.getFieldValue('scaleId'))
                return (scale?.items ?? []).map((item) => (
                  <Form.Item key={item.itemNo} name={['answers', item.itemNo]} label={item.title} rules={[{ required: true, message: '请作答' }]}>
                    <Radio.Group options={optionsOf(item.options)} />
                  </Form.Item>
                ))
              }}</Form.Item>
              <Button type="primary" htmlType="submit" block>提交评估</Button>
            </Form>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

async function patchAppt(row: Appt, status: string, refresh: (key: string) => Promise<void>) {
  try {
    await apiSend('patch', `/api/rcp/appointments/${row.id}`, { version: row.version, status })
    message.success('已更新预约')
    await refresh('staff-appts')
  } catch (error) {
    message.error(error instanceof Error ? error.message : '更新失败')
  }
}
