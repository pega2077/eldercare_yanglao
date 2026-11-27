import { useQuery } from '@tanstack/react-query'
import { Button, Descriptions, Tabs, message } from 'antd'
import { useParams } from 'react-router-dom'
import { apiGet } from '../../api'
import { Perm } from '../../components/Perm'

export function ElderDetail() {
  const { id = '' } = useParams()
  const query = useQuery({ queryKey: ['elder', id], queryFn: () => apiGet<Record<string, unknown>>(`/api/elders/${id}`) })
  const elder = query.data
  return (
    <div>
      <h2>老人档案</h2>
      <Descriptions bordered column={2}>
        <Descriptions.Item label="档案号">{String(elder?.archiveNo ?? '')}</Descriptions.Item>
        <Descriptions.Item label="姓名">{String(elder?.name ?? '')}</Descriptions.Item>
        <Descriptions.Item label="证件号">{String(elder?.idCard ?? '')}</Descriptions.Item>
        <Descriptions.Item label="电话">{String(elder?.phone ?? '')}</Descriptions.Item>
      </Descriptions>
      <Perm code="eld:profile:edit">
        <Button
          style={{ marginTop: 12 }}
          onClick={async () => {
            const full = await apiGet<{ idCard: string | null; phone: string | null }>(`/api/elders/${id}/sensitive`)
            message.info(`证件 ${full.idCard ?? ''} 电话 ${full.phone ?? ''}`)
          }}
        >
          查看全文
        </Button>
      </Perm>
      <Tabs
        style={{ marginTop: 16 }}
        items={[
          { key: 'contacts', label: '联系人', children: <pre>{JSON.stringify(elder?.contacts ?? [], null, 2)}</pre> },
          { key: 'medical', label: '病历药方', children: <pre>{JSON.stringify({ medical: elder?.medicalRecords, rx: elder?.prescriptions }, null, 2)}</pre> },
          { key: 'events', label: '老人事件', children: <pre>{JSON.stringify(elder?.lifeEvents ?? [], null, 2)}</pre> },
          { key: 'exam', label: '体检', children: <pre>{JSON.stringify(elder?.examRecords ?? [], null, 2)}</pre> },
          { key: 'diet', label: '膳食', children: <pre>{JSON.stringify({ plans: elder?.dietPlans, taboos: elder?.taboos }, null, 2)}</pre> },
        ]}
      />
    </div>
  )
}
