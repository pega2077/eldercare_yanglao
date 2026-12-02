import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, DatePicker, List, Select, Space, Typography, message } from 'antd'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { label, text } from '../display'

interface Delivery {
  id: string
  elderId: string
  elderName: string | null
  mealType: string
  floorName: string | null
  bedLabel: string | null
  dishName: string
  status: string
  needReview: boolean
}

export function Deliveries() {
  const auth = useAuth()
  const client = useQueryClient()
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'))
  const [meal, setMeal] = useState<string | undefined>()
  const [floor, setFloor] = useState<string | undefined>()
  const [busy, setBusy] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['staff-deliveries', auth.orgId, date],
    queryFn: () => apiGet<Delivery[]>('/api/diet/deliveries', { date }),
  })
  const floors = useMemo(() => [...new Set((query.data ?? []).map((row) => row.floorName).filter((item): item is string => Boolean(item)))], [query.data])
  const rows = (query.data ?? []).filter((row) => (!meal || row.mealType === meal) && (!floor || row.floorName === floor))
  async function sign(row: Delivery, status: string) {
    if (row.needReview && status === 'delivered') {
      message.error('忌口待复核，不能签收')
      return
    }
    setBusy(row.id)
    try {
      await apiSend('post', `/api/diet/deliveries/${row.id}/sign`, { status })
      message.success('已登记')
      await client.invalidateQueries({ queryKey: ['staff-deliveries'] })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '登记失败')
      if (isConflict(error)) await query.refetch()
    } finally {
      setBusy(null)
    }
  }
  return (
    <div>
      <Typography.Title level={4}>送餐</Typography.Title>
      <DatePicker value={dayjs(date)} allowClear={false} style={{ width: '100%', marginBottom: 8 }} onChange={(value) => value && setDate(value.format('YYYY-MM-DD'))} />
      <Select allowClear placeholder="餐次" style={{ width: '100%', marginBottom: 8 }} value={meal} onChange={setMeal} options={['breakfast', 'lunch', 'dinner', 'snack'].map((code) => ({ value: code, label: label('meal_type', code) }))} />
      <Select allowClear placeholder="楼层" style={{ width: '100%', marginBottom: 12 }} value={floor} onChange={setFloor} options={floors.map((name) => ({ value: name, label: name }))} />
      <List
        loading={query.isLoading}
        dataSource={rows}
        locale={{ emptyText: '没有送餐单' }}
        renderItem={(row) => (
          <List.Item>
            <div style={{ width: '100%' }}>
              <div style={{ fontWeight: 600 }}>{text(row.elderName)} · {text(row.bedLabel)}</div>
              <div>{label('meal_type', row.mealType)} · {text(row.floorName)} · {row.dishName} · {label('delivery_status', row.status)}</div>
              {row.needReview ? <Alert type="warning" showIcon message="忌口待复核，不能签收" style={{ marginTop: 8 }} /> : null}
              <div style={{ marginTop: 8 }}><Link to={`/elders/${row.elderId}`}>饮食与忌口</Link></div>
              {row.status === 'pending' ? (
                <Space style={{ marginTop: 8 }}>
                  <Button type="primary" disabled={row.needReview} loading={busy === row.id} onClick={() => sign(row, 'delivered')}>签收</Button>
                  <Button loading={busy === row.id} onClick={() => sign(row, 'refused')}>拒收</Button>
                  <Button loading={busy === row.id} onClick={() => sign(row, 'undelivered')}>未送达</Button>
                </Space>
              ) : null}
            </div>
          </List.Item>
        )}
      />
    </div>
  )
}
