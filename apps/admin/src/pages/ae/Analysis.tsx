import { useQuery } from '@tanstack/react-query'
import { Button, DatePicker, Select, Space, Table } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'

const dimensions = [
  { value: 'type', label: '类型' },
  { value: 'floor', label: '楼层' },
  { value: 'care_level', label: '护理等级' },
  { value: 'shift', label: '班次' },
  { value: 'hour', label: '时段' },
]

export function Analysis() {
  const stats = useQuery({ queryKey: ['ae-stats'], queryFn: () => apiGet<{ rows: { status: string; eventTypeId: string; _count: { _all: number } }[]; open: number }>('/api/ae/stats') })
  const [dimension, setDimension] = useState('type')
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null)
  const [snapshot, setSnapshot] = useState<Record<string, unknown> | null>(null)
  return (
    <div>
      <h2>事故分析</h2>
      <Space style={{ marginBottom: 12 }}>
        <Select style={{ width: 140 }} value={dimension} onChange={setDimension} options={dimensions} />
        <DatePicker.RangePicker onChange={(values) => setRange(values && values[0] && values[1] ? [values[0], values[1]] : null)} />
        <Button type="primary" onClick={async () => {
          if (!range) return
          const row = await apiSend<Record<string, unknown>>('post', '/api/ae/analyses', {
            dimension,
            periodStart: range[0].format('YYYY-MM-DD'),
            periodEnd: range[1].format('YYYY-MM-DD'),
          })
          setSnapshot(row)
        }}>生成快照</Button>
      </Space>
      <p>未结 {stats.data?.open ?? 0} 件。同一事件的多次跟进仍计 1 件。</p>
      <Table rowKey={(_row, index) => String(index)} dataSource={stats.data?.rows ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'ae_status' }) }, { title: '类型', dataIndex: 'eventTypeId' }, { title: '件数', render: (_value, row) => row._count._all }]} />
      {snapshot ? <pre>{JSON.stringify(snapshot, null, 2)}</pre> : null}
    </div>
  )
}
