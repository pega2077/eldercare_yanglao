import { useQuery } from '@tanstack/react-query'
import { DatePicker, List, Typography } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiGet } from '../api'
import { useAuth } from '../auth'
import { clock, dayText } from '../display'

interface ScheduleRow {
  id: string
  scheduleDate: string
  shift: { name: string; startTime: string; endTime: string; crossMidnight: boolean }
  floor: { name: string } | null
}

export function Schedules() {
  const auth = useAuth()
  const [date, setDate] = useState<string | undefined>()
  const query = useQuery({
    queryKey: ['staff-schedules', auth.orgId, date],
    queryFn: () => apiGet<ScheduleRow[]>('/api/care/schedules', date ? { date } : undefined),
  })
  return (
    <div>
      <Typography.Title level={4}>我的排班</Typography.Title>
      <DatePicker allowClear style={{ marginBottom: 12, width: '100%' }} onChange={(value: Dayjs | null) => setDate(value ? value.format('YYYY-MM-DD') : undefined)} />
      <List
        loading={query.isLoading}
        dataSource={query.data ?? []}
        locale={{ emptyText: '没有排班' }}
        renderItem={(row) => (
          <List.Item>
            <List.Item.Meta
              title={`${dayText(row.scheduleDate)} ${row.shift.name}`}
              description={`${clock(row.shift.startTime)}-${clock(row.shift.endTime)} · ${row.floor?.name ?? '全部楼层'}${row.shift.crossMidnight ? ' · 跨午夜，任务归班次开始日期' : ''}`}
            />
          </List.Item>
        )}
      />
    </div>
  )
}
