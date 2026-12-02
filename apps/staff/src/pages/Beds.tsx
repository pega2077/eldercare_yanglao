import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, List, Select, Typography, message } from 'antd'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGet, apiSend, isConflict } from '../api'
import { useAuth } from '../auth'
import { label, text } from '../display'

interface BedRow {
  bedId: string
  buildingName: string
  floorName: string
  roomNo: string
  bedNo: string
  status: string
  elderId: string | null
  elderName: string | null
  version: number
}

export function Beds() {
  const auth = useAuth()
  const client = useQueryClient()
  const [building, setBuilding] = useState<string | undefined>()
  const [floor, setFloor] = useState<string | undefined>()
  const [status, setStatus] = useState<string | undefined>(auth.can('bed:clean:complete') ? 'to_clean' : undefined)
  const [busy, setBusy] = useState<string | null>(null)
  const query = useQuery({ queryKey: ['staff-beds', auth.orgId], queryFn: () => apiGet<BedRow[]>('/api/bed/board') })
  const buildings = useMemo(() => [...new Set((query.data ?? []).map((row) => row.buildingName))], [query.data])
  const floors = useMemo(() => [...new Set((query.data ?? []).filter((row) => !building || row.buildingName === building).map((row) => row.floorName))], [query.data, building])
  const rows = (query.data ?? []).filter((row) => (!building || row.buildingName === building) && (!floor || row.floorName === floor) && (!status || row.status === status))
  return (
    <div>
      <Typography.Title level={4}>房态与清洁</Typography.Title>
      <Select allowClear placeholder="楼栋" style={{ width: '100%', marginBottom: 8 }} value={building} onChange={setBuilding} options={buildings.map((name) => ({ value: name, label: name }))} />
      <Select allowClear placeholder="楼层" style={{ width: '100%', marginBottom: 8 }} value={floor} onChange={setFloor} options={floors.map((name) => ({ value: name, label: name }))} />
      <Select allowClear placeholder="床位状态" style={{ width: '100%', marginBottom: 12 }} value={status} onChange={setStatus} options={['vacant', 'occupied', 'reserved', 'to_clean', 'disabled'].map((code) => ({ value: code, label: label('bed_status', code) }))} />
      <List
        loading={query.isLoading}
        dataSource={rows}
        locale={{ emptyText: '没有床位' }}
        renderItem={(row) => (
          <List.Item>
            <div style={{ width: '100%' }}>
              <div style={{ fontWeight: 600 }}>{row.buildingName} {row.floorName} {row.roomNo}-{row.bedNo}</div>
              <div>{label('bed_status', row.status)} · {text(row.elderName)}</div>
              {row.elderId ? <Link to={`/elders/${row.elderId}`}>老人摘要</Link> : null}
              {row.status === 'to_clean' && auth.can('bed:clean:complete') ? (
                <Button
                  type="primary"
                  style={{ marginTop: 8 }}
                  loading={busy === row.bedId}
                  onClick={async () => {
                    setBusy(row.bedId)
                    try {
                      await apiSend('post', `/api/bed/beds/${row.bedId}/clean`, { version: row.version })
                      message.success('已登记清洁完成')
                      await client.invalidateQueries({ queryKey: ['staff-beds'] })
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '登记失败')
                      if (isConflict(error)) await query.refetch()
                    } finally {
                      setBusy(null)
                    }
                  }}
                >清洁完成</Button>
              ) : null}
            </div>
          </List.Item>
        )}
      />
    </div>
  )
}
