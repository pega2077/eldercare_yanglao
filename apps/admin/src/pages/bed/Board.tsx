import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Card, Col, DatePicker, Modal, Row, Select, Tag, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'

interface BedCard {
  floorName: string
  roomNo: string
  bedNo: string
  status: string
  elderName: string | null
  bedId: string
}

interface BedRow { id: string; version: number; status: string }
interface ReservationRow { id: string; reservationNo: string; elderName: string | null; status: string }

const color: Record<string, string> = {
  vacant: 'green',
  reserved: 'gold',
  occupied: 'blue',
  to_clean: 'orange',
  disabled: 'default',
}

export function Board() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['board'], queryFn: () => apiGet<BedCard[]>('/api/bed/board') })
  const beds = useQuery({ queryKey: ['beds'], queryFn: () => apiGet<BedRow[]>('/api/bed/beds') })
  const reservations = useQuery({ queryKey: ['reservations'], queryFn: () => apiGet<{ list: ReservationRow[] }>('/api/chk/reservations?page=1&pageSize=100') })
  const versions = new Map((beds.data ?? []).map((bed) => [bed.id, bed.version]))
  const [hold, setHold] = useState<BedCard | null>(null)
  const [reservationId, setReservationId] = useState<string>()
  const [holdUntil, setHoldUntil] = useState<Dayjs | null>(null)
  const floors = new Map<string, BedCard[]>()
  for (const bed of query.data ?? []) {
    const list = floors.get(bed.floorName) ?? []
    list.push(bed)
    floors.set(bed.floorName, list)
  }

  async function changeStatus(bed: BedCard, status: string, statusReason?: string) {
    await apiSend('post', `/api/bed/beds/${bed.bedId}/status`, { version: versions.get(bed.bedId) ?? 0, status, reason: statusReason })
    message.success('床位状态已更新')
    await client.invalidateQueries({ queryKey: ['board'] })
    await client.invalidateQueries({ queryKey: ['beds'] })
  }

  return (
    <div>
      <h2>房态图</h2>
      {[...floors.entries()].map(([floor, items]) => (
        <Card key={floor} title={floor} style={{ marginBottom: 12 }}>
          <Row gutter={[8, 8]}>
            {items.map((bed) => (
              <Col key={bed.bedId} span={6}>
                <Card size="small">
                  <div>{bed.roomNo}-{bed.bedNo}</div>
                  <Tag color={color[bed.status] ?? 'default'}>{showCell(bed.status, { dict: 'bed_status' })}</Tag>
                  <div>{bed.elderName ?? '空'}</div>
                  {bed.status === 'vacant' || bed.status === 'reserved' ? (
                    <>
                      <Button type="link" size="small" onClick={() => navigate(`/chk/admission?bedId=${bed.bedId}`)}>办理入院</Button>
                      <Button type="link" size="small" onClick={() => setHold(bed)}>锁定</Button>
                    </>
                  ) : null}
                  {bed.status === 'to_clean' ? <Button type="link" size="small" onClick={() => changeStatus(bed, 'vacant', '清洁完成')}>清洁完成</Button> : null}
                  {bed.status !== 'disabled' && bed.status !== 'occupied' ? (
                    <Button type="link" size="small" danger onClick={async () => {
                      const text = window.prompt('请填写停用原因')
                      if (!text) return
                      await changeStatus(bed, 'disabled', text)
                    }}>停用</Button>
                  ) : null}
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      ))}
      <Modal title="选房锁定" open={!!hold} onCancel={() => setHold(null)} onOk={async () => {
        if (!hold || !reservationId || !holdUntil) {
          message.error('请选择候住单和截止时间')
          return
        }
        try {
          await apiSend('post', '/api/chk/holds', {
            reservationId,
            bedId: hold.bedId,
            version: versions.get(hold.bedId) ?? 0,
            holdUntil: holdUntil.toISOString(),
          })
          message.success('已锁定')
          setHold(null)
          await client.invalidateQueries({ queryKey: ['board'] })
        } catch (error) {
          message.error(error instanceof Error ? error.message : '锁定失败')
        }
      }}>
        <Select style={{ width: '100%', marginBottom: 8 }} placeholder="候住单" value={reservationId} onChange={setReservationId} options={(reservations.data?.list ?? []).filter((item) => item.status !== 'cancelled').map((item) => ({ value: item.id, label: `${item.reservationNo} ${item.elderName ?? ''}` }))} />
        <DatePicker showTime style={{ width: '100%' }} value={holdUntil} onChange={setHoldUntil} />
      </Modal>
    </div>
  )
}
