import { STAFF_ENTRIES } from '@yanglao/shared'
import { useQuery } from '@tanstack/react-query'
import { Alert, Card, Col, Row, Typography } from 'antd'
import { Link } from 'react-router-dom'
import { apiGet } from '../api'
import { useAuth } from '../auth'
import { text } from '../display'

interface ShiftCard {
  shiftName: string
  scheduleDate: string
  startTime: string
  endTime: string
  crossMidnight: boolean
  floorName: string | null
}

interface WorkbenchData {
  orgName: string
  employeeId: string | null
  shift: ShiftCard | null
  counts: Record<string, number>
}

const COUNT_KEY: Record<string, string> = {
  '/tasks': 'tasks',
  '/handovers': 'handovers',
  '/leaves': 'returns',
  '/med': 'meds',
  '/deliveries': 'deliveries',
  '/beds': 'cleaning',
  '/events': 'events',
}

export function Workbench() {
  const auth = useAuth()
  const query = useQuery({ queryKey: ['staff-workbench', auth.orgId], queryFn: () => apiGet<WorkbenchData>('/api/staff/workbench') })
  const data = query.data
  const entries = STAFF_ENTRIES.filter((entry) => auth.canAny(entry.codes))
  const shift = data?.shift
  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>{text(data?.orgName)}</Typography.Title>
      <Typography.Paragraph>
        {shift ? `${shift.scheduleDate} ${shift.shiftName} ${shift.startTime}-${shift.endTime}${shift.crossMidnight ? '（跨午夜）' : ''}${shift.floorName ? ` ${shift.floorName}` : ''}` : '未排班'}
      </Typography.Paragraph>
      {!data?.employeeId ? <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="当前账号未绑定员工，需要员工身份的登记请联系管理员。" /> : null}
      {typeof data?.counts.teamTasks === 'number' ? <Alert type="info" showIcon style={{ marginBottom: 12 }} message={`班组未完成护理 ${data.counts.teamTasks} 项`} /> : null}
      <Row gutter={[12, 12]}>
        <Col span={12}>
          <Link to="/profile">
            <Card size="small" hoverable>
              <div style={{ fontWeight: 600 }}>个人信息</div>
              <div>账号与员工</div>
            </Card>
          </Link>
        </Col>
        {entries.map((entry) => {
          const count = COUNT_KEY[entry.path] ? data?.counts[COUNT_KEY[entry.path]] : undefined
          return (
            <Col span={12} key={entry.path}>
              <Link to={entry.path}>
                <Card size="small" hoverable>
                  <div style={{ fontWeight: 600 }}>{entry.title}</div>
                  <div>{count == null ? '进入' : `待处理 ${count}`}</div>
                </Card>
              </Link>
            </Col>
          )
        })}
      </Row>
    </div>
  )
}
