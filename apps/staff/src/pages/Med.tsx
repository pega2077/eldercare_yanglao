import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, DatePicker, Form, Input, List, Typography, message } from 'antd'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { label, text } from '../display'

interface Todo {
  orderItemId: string
  elderId: string
  elderName: string
  drugName: string
  drugSource: string
  spec: string | null
  dosage: string | null
  frequency: string | null
  route: string | null
  unit: string | null
  remain: string | null
  planSlot?: string
  result: string | null
}
interface TodoPage { date: string; todos: Todo[]; unscheduled: Todo[] }
interface OwnDrug { id: string; drugName: string; spec: string | null; batchNo: string | null; expireDate: string | null; qtyRemain: string; location: string | null }
interface Txn { id: string; txnType: string; qty: string; txnAt: string }

export function Med() {
  const auth = useAuth()
  const client = useQueryClient()
  const [params] = useSearchParams()
  const elderId = params.get('elderId') ?? undefined
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [qty, setQty] = useState<Record<string, string>>({})
  const [reason, setReason] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const todos = useQuery({
    queryKey: ['staff-med', auth.orgId, date, elderId],
    enabled: auth.can('med:order:view'),
    queryFn: () => apiGet<TodoPage>('/api/med/todos', { date, elderId }),
  })
  const own = useQuery({
    queryKey: ['staff-own', auth.orgId, elderId],
    enabled: auth.can('med:own:view') && Boolean(elderId),
    queryFn: () => apiGet<OwnDrug[]>('/api/med/own-drugs', { elderId }),
  })

  async function dispense(row: Todo, result: string) {
    const amount = qty[row.planSlot ?? row.orderItemId] || '1'
    const remark = reason[row.planSlot ?? row.orderItemId]
    if ((result === 'refused' || result === 'missed') && !remark?.trim()) {
      message.error('请填写原因')
      return
    }
    setBusy(row.planSlot ?? row.orderItemId)
    try {
      await apiSend('post', '/api/med/dispenses', {
        orderItemId: row.orderItemId,
        qty: amount,
        result,
        remark,
        planTime: row.planSlot,
      })
      message.success('已登记')
      await client.invalidateQueries({ queryKey: ['staff-med'] })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '登记失败')
      if (isConflict(error)) await todos.refetch()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <Typography.Title level={4}>用药与自带药</Typography.Title>
      {auth.can('med:order:view') ? (
        <>
          <DatePicker value={dayjs(date)} allowClear={false} style={{ width: '100%', marginBottom: 12 }} onChange={(value) => value && setDate(value.format('YYYY-MM-DD'))} />
          {(todos.data?.unscheduled.length ?? 0) > 0 ? <Alert type="info" showIcon style={{ marginBottom: 12 }} message="有用药单缺少给药时点，请由授权人员补齐后才会进入待办。" /> : null}
          <List
            loading={todos.isLoading}
            dataSource={todos.data?.todos ?? []}
            locale={{ emptyText: '没有待给药时点' }}
            renderItem={(row) => {
              const key = row.planSlot ?? row.orderItemId
              return (
                <List.Item>
                  <div style={{ width: '100%' }}>
                    <div style={{ fontWeight: 600 }}>{row.elderName} · {row.drugName}</div>
                    <div>{row.planSlot} · {row.drugSource === 'own' ? '自带药' : '药房'} · {text(row.spec)} · 剂量 {text(row.dosage)} {text(row.unit)}</div>
                    <div>{text(row.frequency)} · {text(row.route)} · 余量 {text(row.remain)} · {row.result ? label('dispense_result', row.result) : '待发'}</div>
                    {!row.result && auth.can('med:dispense:create') ? (
                      <div style={{ marginTop: 8 }}>
                        <Input placeholder="实际数量" value={qty[key]} onChange={(event) => setQty({ ...qty, [key]: event.target.value })} />
                        <Input style={{ marginTop: 8 }} placeholder="拒用或遗漏原因" value={reason[key]} onChange={(event) => setReason({ ...reason, [key]: event.target.value })} />
                        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                          <Button type="primary" loading={busy === key} onClick={() => dispense(row, 'given')}>已发</Button>
                          <Button loading={busy === key} onClick={() => dispense(row, 'refused')}>拒用</Button>
                          <Button loading={busy === key} onClick={() => dispense(row, 'missed')}>遗漏</Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </List.Item>
              )
            }}
          />
        </>
      ) : null}
      {auth.can('med:own:view') ? (
        <>
          <Typography.Title level={5}>自带药</Typography.Title>
          {!elderId ? <Alert type="info" showIcon message="请从老人摘要进入后登记收退。" /> : null}
          {auth.can('med:own:create') && elderId ? (
            <Form
              layout="vertical"
              onFinish={async (values: { drugName: string; qty: string; spec?: string; batchNo?: string; expireDate?: Dayjs; sourcePerson?: string; location?: string }) => {
                try {
                  await apiSend('post', '/api/med/own-drugs', {
                    elderId,
                    admissionId: params.get('admissionId') ?? undefined,
                    drugName: values.drugName,
                    qty: values.qty,
                    spec: values.spec,
                    batchNo: values.batchNo,
                    expireDate: values.expireDate?.format('YYYY-MM-DD'),
                    sourcePerson: values.sourcePerson,
                    location: values.location,
                  })
                  message.success('已接收')
                  await client.invalidateQueries({ queryKey: ['staff-own'] })
                } catch (error) {
                  message.error(error instanceof Error ? error.message : '接收失败')
                }
              }}
            >
              <Form.Item name="drugName" label="药品" rules={[{ required: true }]}><Input /></Form.Item>
              <Form.Item name="qty" label="数量" rules={[{ required: true }]}><Input /></Form.Item>
              <Form.Item name="spec" label="规格"><Input /></Form.Item>
              <Form.Item name="batchNo" label="批次"><Input /></Form.Item>
              <Form.Item name="expireDate" label="效期"><DatePicker style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="sourcePerson" label="送药人"><Input /></Form.Item>
              <Form.Item name="location" label="存放位置"><Input /></Form.Item>
              <Button type="primary" htmlType="submit" block>接收</Button>
            </Form>
          ) : null}
          <List
            dataSource={own.data ?? []}
            renderItem={(row) => <OwnRow key={row.id} row={row} canReturn={auth.can('med:own:edit')} onDone={() => own.refetch()} />}
          />
        </>
      ) : null}
    </div>
  )
}

function OwnRow({ row, canReturn, onDone }: { row: OwnDrug; canReturn: boolean; onDone: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false)
  const [qty, setQty] = useState('')
  const txns = useQuery({ queryKey: ['staff-own-txns', row.id], enabled: open, queryFn: () => apiGet<Txn[]>(`/api/med/own-drugs/${row.id}/txns`) })
  return (
    <List.Item>
      <div style={{ width: '100%' }}>
        <div>{row.drugName} · 余量 {row.qtyRemain} · {text(row.location)}</div>
        <div>批次 {text(row.batchNo)} · 效期 {text(row.expireDate).slice(0, 10)}</div>
        {canReturn ? (
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <Input placeholder="退还数量" value={qty} onChange={(event) => setQty(event.target.value)} />
            <Button onClick={async () => {
              try {
                await apiSend('post', `/api/med/own-drugs/${row.id}/return`, { qty })
                message.success('已退还')
                setQty('')
                await onDone()
              } catch (error) {
                message.error(error instanceof Error ? error.message : '退还失败')
              }
            }}>退还</Button>
          </div>
        ) : null}
        <Button type="link" onClick={() => setOpen((value) => !value)}>{open ? '收起流水' : '收发退流水'}</Button>
        {open ? <div>{(txns.data ?? []).map((txn) => <div key={txn.id}>{label('own_drug_txn', txn.txnType)} {txn.qty}</div>)}</div> : null}
      </div>
    </List.Item>
  )
}
