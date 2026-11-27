import { useQuery } from '@tanstack/react-query'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Schedules() {
  const shifts = useQuery({ queryKey: ['Shifts'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/care/shifts') })
  return (
    <SimpleList
      title="护理排班"
      path="/api/care/schedules"
      createPath="/api/care/schedules"
      queryKey="Schedules"
      perm="care:schedule:edit"
      viewCode="care:schedule:view"
      module="care"
      columns={[{ title: '日期', dataIndex: 'scheduleDate', kind: 'date' }, { title: '班次', dataIndex: 'shiftId' }, { title: '员工', dataIndex: 'employeeId' }, { title: '状态', dataIndex: 'status', labels: { published: '已发布' } }]}
      fields={[
        { name: 'scheduleDate', label: '日期', required: true, kind: 'date' },
        { name: 'shiftId', label: '班次', required: true, kind: 'select', options: (shifts.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
        { name: 'employeeId', label: '员工', required: true, kind: 'employee' },
      ]}
      actions={[{
        label: '替班',
        perm: 'care:schedule:edit',
        run: async (row) => {
          const employeeId = window.prompt('替班员工编号')
          const reason = window.prompt('替班原因')
          if (!employeeId || !reason) return
          await apiSend('post', `/api/care/schedules/${String(row.id)}/substitute`, { employeeId, reason })
        },
      }]}
    />
  )
}
