import { useQuery } from '@tanstack/react-query'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Employees() {
  const departments = useQuery({ queryKey: ['departments'], queryFn: () => apiGet<{ id: string; name: string; status: string }[]>('/api/hr/departments') })
  const positions = useQuery({ queryKey: ['positions'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/hr/positions') })
  const deptOptions = (departments.data ?? []).filter((item) => item.status === 'enabled').map((item) => ({ value: item.id, label: item.name }))
  const positionOptions = (positions.data ?? []).map((item) => ({ value: item.id, label: item.name }))
  return (
    <SimpleList
      title="员工"
      path="/api/hr/employees"
      createPath="/api/hr/employees"
      editPath="/api/hr/employees"
      queryKey="Employees"
      perm="hr:employee:create"
      viewCode="hr:employee:view"
      module="hr"
      serverPage
      columns={[
        { title: '工号', dataIndex: 'empNo' },
        { title: '姓名', dataIndex: 'name' },
        { title: '电话', dataIndex: 'phone' },
        { title: '状态', dataIndex: 'status', dict: 'employee_status' },
      ]}
      fields={[
        { name: 'empNo', label: '工号', required: true, when: 'create' },
        { name: 'name', label: '姓名', required: true },
        { name: 'deptId', label: '部门', kind: 'select', options: deptOptions },
        { name: 'positionId', label: '岗位', kind: 'select', options: positionOptions },
        { name: 'phone', label: '电话' },
        { name: 'idCard', label: '证件号', when: 'create' },
      ]}
      statusOptions={[{ value: 'active', label: '在职' }, { value: 'left', label: '离职' }]}
      actions={[{
        label: '离职',
        perm: 'hr:employee:edit',
        when: (row) => row.status !== 'left',
        run: (row) => apiSend('patch', `/api/hr/employees/${String(row.id)}`, { version: Number(row.version), status: 'left' }),
      }]}
    />
  )
}
