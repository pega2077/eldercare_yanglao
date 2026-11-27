import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Departments() {
  return (
    <SimpleList
      title="部门"
      path="/api/hr/departments"
      createPath="/api/hr/departments"
      editPath="/api/hr/departments"
      queryKey="Departments"
      perm="hr:department:edit"
      viewCode="hr:department:view"
      module="hr"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[
        { name: 'code', label: '编码', required: true, when: 'create' },
        { name: 'name', label: '名称', required: true },
      ]}
      statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
      actions={[
        {
          label: '停用',
          perm: 'hr:department:edit',
          when: (row) => row.status !== 'disabled',
          run: (row) => apiSend('patch', `/api/hr/departments/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
        },
        {
          label: '删除',
          perm: 'hr:department:edit',
          danger: true,
          run: (row) => apiSend('delete', `/api/hr/departments/${String(row.id)}`),
        },
      ]}
    />
  )
}
