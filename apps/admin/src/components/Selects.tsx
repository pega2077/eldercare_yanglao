import { useQuery } from '@tanstack/react-query'
import { Select } from 'antd'
import { apiGet } from '../api'

export function DictSelect({ typeCode, value, onChange }: { typeCode: string; value?: string; onChange?: (value: string) => void }) {
  const query = useQuery({
    queryKey: ['dicts', typeCode],
    queryFn: () => apiGet<{ code: string; items: { itemCode: string; itemLabel: string; orgId: string | null }[] }[]>('/api/sys/dicts/types'),
  })
  const type = (query.data ?? []).find((item) => item.code === typeCode)
  const orgItems = type?.items.filter((item) => item.orgId) ?? []
  const items = orgItems.length ? orgItems : type?.items ?? []
  return <Select value={value} onChange={onChange} options={items.map((item) => ({ value: item.itemCode, label: item.itemLabel }))} />
}

export function EmployeeSelect({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  const query = useQuery({ queryKey: ['employees'], queryFn: () => apiGet<{ list: { id: string; name: string }[] }>('/api/hr/employees?page=1&pageSize=100') })
  return <Select value={value} onChange={onChange} options={(query.data?.list ?? []).map((item) => ({ value: item.id, label: item.name }))} />
}

export function ElderSelect({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  const query = useQuery({ queryKey: ['elders'], queryFn: () => apiGet<{ list: { id: string; name: string; archiveNo: string }[] }>('/api/elders?page=1&pageSize=100') })
  return <Select style={{ width: 180 }} placeholder="老人" value={value} onChange={onChange} options={(query.data?.list ?? []).map((item) => ({ value: item.id, label: `${item.name} ${item.archiveNo}` }))} />
}
