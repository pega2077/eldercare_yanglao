import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, InputNumber, Select, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'

interface QueueRow {
  id: string
  queueNo: number
  priority: number
  status: string
  version: number
  reservation: { reservationNo: string; elderName: string | null }
}
interface ReservationRow { id: string; reservationNo: string; elderName: string | null; status: string }

export function Queue() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['queue'], queryFn: () => apiGet<QueueRow[]>('/api/chk/queue') })
  const reservations = useQuery({ queryKey: ['reservations'], queryFn: () => apiGet<{ list: ReservationRow[] }>('/api/chk/reservations?page=1&pageSize=100') })
  const [reservationId, setReservationId] = useState<string>()
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['queue'] })
  }
  return (
    <div>
      <h2>分类排序</h2>
      <Space style={{ marginBottom: 12 }}>
        <Select style={{ width: 260 }} placeholder="候住单" value={reservationId} onChange={setReservationId} options={(reservations.data?.list ?? []).map((item) => ({ value: item.id, label: `${item.reservationNo} ${item.elderName ?? ''}` }))} />
        <Button type="primary" onClick={async () => {
          if (!reservationId) return
          await apiSend('post', '/api/chk/queue', { reservationId })
          message.success('已入队')
          await refresh()
        }}>入队</Button>
      </Space>
      <Table
        rowKey="id"
        dataSource={query.data ?? []}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '序号', dataIndex: 'queueNo' },
          { title: '优先级', dataIndex: 'priority' },
          { title: '候住单', render: (_value, row) => `${row.reservation.reservationNo} ${row.reservation.elderName ?? ''}` },
          { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'reservation_status' }) },
          {
            title: '操作',
            render: (_value, row) => (
              <Space>
                <InputNumber size="small" defaultValue={row.priority} onBlur={async (event) => {
                  await apiSend('patch', `/api/chk/queue/${row.id}`, { version: row.version, priority: Number(event.target.value) })
                  await refresh()
                }} />
                <Button size="small" onClick={async () => {
                  await apiSend('patch', `/api/chk/queue/${row.id}`, { version: row.version, status: 'invited' })
                  message.success('已邀约')
                  await refresh()
                }}>邀约</Button>
              </Space>
            ),
          },
        ]}
      />
    </div>
  )
}
