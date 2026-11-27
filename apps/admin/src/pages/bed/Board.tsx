import { useQuery } from '@tanstack/react-query'
import { Button, Card, Col, Row, Tag } from 'antd'
import { useNavigate } from 'react-router-dom'
import { apiGet } from '../../api'

interface BedCard {
  floorName: string
  roomNo: string
  bedNo: string
  status: string
  elderName: string | null
  bedId: string
}

const color: Record<string, string> = {
  vacant: 'green',
  reserved: 'gold',
  occupied: 'blue',
  to_clean: 'orange',
  disabled: 'default',
}

export function Board() {
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['board'], queryFn: () => apiGet<BedCard[]>('/api/bed/board') })
  const floors = new Map<string, BedCard[]>()
  for (const bed of query.data ?? []) {
    const list = floors.get(bed.floorName) ?? []
    list.push(bed)
    floors.set(bed.floorName, list)
  }
  return (
    <div>
      <h2>房态图</h2>
      {[...floors.entries()].map(([floor, beds]) => (
        <Card key={floor} title={floor} style={{ marginBottom: 12 }}>
          <Row gutter={[8, 8]}>
            {beds.map((bed) => (
              <Col key={bed.bedId} span={4}>
                <Card size="small">
                  <div>{bed.roomNo}-{bed.bedNo}</div>
                  <Tag color={color[bed.status] ?? 'default'}>{bed.status}</Tag>
                  <div>{bed.elderName ?? '空'}</div>
                  {bed.status === 'vacant' || bed.status === 'reserved' ? (
                    <Button type="link" size="small" onClick={() => navigate(`/chk/admission?bedId=${bed.bedId}`)}>选房</Button>
                  ) : null}
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      ))}
    </div>
  )
}
