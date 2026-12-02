import { ATTACHMENT_BIZ } from '@yanglao/shared'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, List, Select, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiGet, apiSend, apiUpload } from '../api'
import { useAuth } from '../auth'
import { label, text, when } from '../display'

interface EventType { id: string; name: string }
interface EventRow { id: string; eventNo: string; status: string; occurAt: string; description: string; elderName: string | null }
interface Follow { action: string; result: string | null; followAt: string }
interface EventDetail extends EventRow { location: string | null; measuresTaken: string | null; recordedAt: string; follows: Follow[] }
interface Page<T> { list: T[] }
interface Attachment { id: string; fileName: string; fileUrl: string; version: number }

export function Events() {
  const auth = useAuth()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const [current, setCurrent] = useState<string | null>(params.get('eventId'))
  const [file, setFile] = useState<File | null>(null)
  const types = useQuery({ queryKey: ['staff-ae-types', auth.orgId], enabled: auth.can('ae:event:create'), queryFn: () => apiGet<EventType[]>('/api/ae/types') })
  const list = useQuery({ queryKey: ['staff-events', auth.orgId], queryFn: () => apiGet<Page<EventRow>>('/api/ae/events', { page: 1, pageSize: 20 }) })
  const detail = useQuery({ queryKey: ['staff-event', current], enabled: Boolean(current), queryFn: () => apiGet<EventDetail>(`/api/ae/events/${current}`) })
  const photos = useQuery({
    queryKey: ['staff-event-photos', current],
    enabled: Boolean(current),
    queryFn: () => apiGet<Page<Attachment>>('/api/sys/attachments', { page: 1, pageSize: 20, bizType: ATTACHMENT_BIZ.aeEvent, bizId: current }),
  })
  return (
    <div>
      <Typography.Title level={4}>不良事件</Typography.Title>
      {auth.can('ae:event:create') ? (
        <Form
          layout="vertical"
          initialValues={{ elderId: params.get('elderId') ?? undefined, admissionId: params.get('admissionId') ?? undefined }}
          onFinish={async (values: { eventTypeId: string; occurAt: Dayjs; location?: string; description: string; measuresTaken?: string; elderId?: string; admissionId?: string }) => {
            try {
              const created = await apiSend<{ id: string }>('post', '/api/ae/events', {
                eventTypeId: values.eventTypeId,
                elderId: values.elderId || undefined,
                admissionId: values.admissionId || undefined,
                occurAt: values.occurAt.toISOString(),
                location: values.location,
                description: values.description,
                measuresTaken: values.measuresTaken,
              })
              message.success('事件已登记，照片可稍后补传')
              setCurrent(created.id)
              await client.invalidateQueries({ queryKey: ['staff-events'] })
            } catch (error) {
              message.error(error instanceof Error ? error.message : '登记失败')
            }
          }}
        >
          <Form.Item name="eventTypeId" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
            <Select options={(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))} />
          </Form.Item>
          <Form.Item name="elderId" label="老人编号"><Input /></Form.Item>
          <Form.Item name="admissionId" hidden><Input /></Form.Item>
          <Form.Item name="occurAt" label="发生时间" rules={[{ required: true, message: '请选择发生时间' }]}><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="location" label="地点"><Input /></Form.Item>
          <Form.Item name="description" label="经过" rules={[{ required: true, message: '请填写经过' }]}><Input.TextArea rows={3} /></Form.Item>
          <Form.Item name="measuresTaken" label="已采取措施"><Input.TextArea rows={2} /></Form.Item>
          <Button type="primary" htmlType="submit" block>登记事件</Button>
        </Form>
      ) : null}
      <List
        style={{ marginTop: 16 }}
        loading={list.isLoading}
        dataSource={list.data?.list ?? []}
        renderItem={(row) => (
          <List.Item>
            <Button type="link" onClick={() => setCurrent(row.id)}>{row.eventNo} · {text(row.elderName)} · {label('ae_status', row.status)} · {when(row.occurAt)}</Button>
          </List.Item>
        )}
      />
      {detail.data ? (
        <div style={{ marginTop: 16 }}>
          <Typography.Title level={5}>{detail.data.eventNo}</Typography.Title>
          <p>发生 {when(detail.data.occurAt)} · 登记 {when(detail.data.recordedAt)}</p>
          <p>地点：{text(detail.data.location)}</p>
          <p>经过：{detail.data.description}</p>
          <p>措施：{text(detail.data.measuresTaken)}</p>
          <p>跟进：{detail.data.follows.length === 0 ? '-' : detail.data.follows.map((item) => `${when(item.followAt)} ${item.action}`).join('；')}</p>
          {auth.can('ae:event:edit') ? (
            <Form layout="vertical" onFinish={async (values: { action: string; result?: string }) => {
              try {
                await apiSend('post', `/api/ae/events/${detail.data?.id}/follow`, values)
                message.success('已添加跟进')
                await detail.refetch()
              } catch (error) {
                message.error(error instanceof Error ? error.message : '跟进失败')
              }
            }}>
              <Form.Item name="action" label="跟进" rules={[{ required: true, message: '请填写跟进' }]}><Input /></Form.Item>
              <Form.Item name="result" label="结果"><Input /></Form.Item>
              <Button htmlType="submit">添加跟进</Button>
            </Form>
          ) : null}
          <Typography.Title level={5}>照片</Typography.Title>
          <List dataSource={photos.data?.list ?? []} locale={{ emptyText: '还没有照片' }} renderItem={(row) => (
            <List.Item actions={auth.can('ae:event:edit') ? [
              <Button key="del" onClick={async () => {
                try {
                  await apiSend('delete', `/api/sys/attachments/${row.id}`, { version: row.version })
                  await photos.refetch()
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '删除失败')
                }
              }}>删除</Button>,
            ] : undefined}>
              <a href={row.fileUrl} target="_blank" rel="noreferrer">{row.fileName}</a>
            </List.Item>
          )} />
          {auth.can('ae:event:create') || auth.can('ae:event:edit') ? (
            <div style={{ marginTop: 8 }}>
              <input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <Button style={{ marginTop: 8 }} disabled={!file} onClick={async () => {
                if (!file || !current) return
                const body = new FormData()
                body.set('bizType', ATTACHMENT_BIZ.aeEvent)
                body.set('bizId', current)
                body.set('file', file)
                try {
                  await apiUpload('/api/sys/attachments', body)
                  message.success('照片已上传')
                  setFile(null)
                  await photos.refetch()
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '上传失败，可稍后重试')
                }
              }}>上传照片</Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
