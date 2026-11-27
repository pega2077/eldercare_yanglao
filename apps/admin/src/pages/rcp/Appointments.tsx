import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

async function setStatus(row: Record<string, unknown>, status: string) {
  await apiSend('patch', `/api/rcp/appointments/${String(row.id)}`, { version: Number(row.version), status })
}

export function Appointments() {
  return (
    <SimpleList
      title="参观预约"
      path="/api/rcp/appointments"
      createPath="/api/rcp/appointments"
      queryKey="Appointments"
      perm="rcp:appt:create"
      viewCode="rcp:appt:view"
      module="rcp"
      serverPage
      columns={[{ title: '单号', dataIndex: 'apptNo' }, { title: '访客', dataIndex: 'visitorName' }, { title: '日期', dataIndex: 'apptDate', kind: 'date' }, { title: '状态', dataIndex: 'status', dict: 'appt_status' }]}
      fields={[
        { name: 'apptType', label: '类型', required: true, kind: 'select', options: [{ value: 'visit', label: '参观' }, { value: 'consult', label: '咨询' }] },
        { name: 'visitorName', label: '访客', required: true },
        { name: 'phone', label: '电话' },
        { name: 'apptDate', label: '日期', required: true, kind: 'date' },
        { name: 'peopleCount', label: '人数', kind: 'number' },
      ]}
      actions={[
        { label: '确认', perm: 'rcp:appt:edit', when: (row) => row.status === 'pending', run: (row) => setStatus(row, 'confirmed') },
        { label: '到访', perm: 'rcp:appt:edit', when: (row) => row.status === 'pending' || row.status === 'confirmed', run: (row) => apiSend('post', `/api/rcp/appointments/${String(row.id)}/arrive`) },
        { label: '取消', perm: 'rcp:appt:edit', when: (row) => row.status === 'pending' || row.status === 'confirmed', run: (row) => setStatus(row, 'cancelled') },
        { label: '爽约', perm: 'rcp:appt:edit', when: (row) => row.status === 'pending' || row.status === 'confirmed', run: (row) => setStatus(row, 'no_show') },
      ]}
    />
  )
}
