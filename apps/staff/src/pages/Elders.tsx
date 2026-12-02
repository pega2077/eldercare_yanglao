import { useQuery } from '@tanstack/react-query'
import { Input, List, Typography } from 'antd'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { apiGet } from '../api'
import { useAuth } from '../auth'
import { label, text } from '../display'

interface ElderCard {
  id: string
  name: string
  admissionId: string | null
  admissionStatus: string | null
  bedLabel: string | null
  careLevel: string | null
  allergy: string | null
  taboos: string[]
  dietPlans: string[]
  contacts: { name: string; relation: string | null; phone: string | null; isEmergency: boolean }[]
  canMedical: boolean
  canExam: boolean
}

export function Elders() {
  const auth = useAuth()
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const keyword = params.get('keyword') ?? ''
  const list = useQuery({
    queryKey: ['staff-elders', auth.orgId, keyword],
    enabled: !id,
    queryFn: () => apiGet<ElderCard[]>('/api/staff/elders', { keyword }),
  })
  const detail = useQuery({
    queryKey: ['staff-elder', auth.orgId, id],
    enabled: Boolean(id),
    queryFn: () => apiGet<ElderCard>(`/api/staff/elders/${id}`),
  })
  if (id) {
    const row = detail.data
    return (
      <div>
        <Typography.Title level={4}>{text(row?.name)}</Typography.Title>
        <p>房床：{text(row?.bedLabel)}</p>
        <p>入住：{row?.admissionStatus ? label('admission_status', row.admissionStatus) : '-'}</p>
        <p>护理等级：{text(row?.careLevel)}</p>
        <p>过敏：{text(row?.allergy)}</p>
        <p>忌口：{row?.taboos.length ? row.taboos.join('、') : '-'}</p>
        <p>饮食计划：{row?.dietPlans.length ? row.dietPlans.join('、') : '-'}</p>
        <p>联系人：{row?.contacts.length ? row.contacts.map((item) => `${item.name} ${item.phone ?? ''}`).join('；') : '-'}</p>
        {row?.canMedical ? <p>病历和药方可在管理端档案中查看。</p> : null}
        {row?.canExam ? <p>体检可在管理端档案中查看。</p> : null}
        <Link to={`/tasks?elderId=${row?.id ?? ''}`}>护理登记</Link>
        {' · '}
        <Link to={`/med?elderId=${row?.id ?? ''}`}>用药</Link>
        {' · '}
        <Link to={`/leaves?elderId=${row?.id ?? ''}&admissionId=${row?.admissionId ?? ''}`}>请假</Link>
        {' · '}
        <Link to={`/events?elderId=${row?.id ?? ''}&admissionId=${row?.admissionId ?? ''}`}>事件</Link>
      </div>
    )
  }
  return (
    <div>
      <Typography.Title level={4}>老人</Typography.Title>
      <Input.Search
        placeholder="姓名或房床"
        allowClear
        defaultValue={keyword}
        onSearch={(value) => setParams(value ? { keyword: value } : {})}
      />
      <List
        loading={list.isLoading}
        dataSource={list.data ?? []}
        locale={{ emptyText: '没有老人' }}
        renderItem={(row) => (
          <List.Item>
            <Link to={`/elders/${row.id}`}>{row.name} · {text(row.bedLabel)} · {text(row.careLevel)}</Link>
          </List.Item>
        )}
      />
    </div>
  )
}
