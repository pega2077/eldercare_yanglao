import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Positions() {
  return (
    <SimpleList
      title="岗位"
      path="/api/hr/positions"
      createPath="/api/hr/positions"
      editPath="/api/hr/positions"
      queryKey="Positions"
      perm="hr:position:edit"
      viewCode="hr:position:view"
      module="hr"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[
        { name: 'code', label: '编码', required: true, when: 'create' },
        { name: 'name', label: '名称', required: true },
        { name: 'duties', label: '职责', kind: 'textarea' },
      ]}
      statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
      actions={[
        {
          label: '停用',
          perm: 'hr:position:edit',
          when: (row) => row.status !== 'disabled',
          run: (row) => apiSend('patch', `/api/hr/positions/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
        },
        {
          label: '删除',
          perm: 'hr:position:edit',
          danger: true,
          run: (row) => apiSend('delete', `/api/hr/positions/${String(row.id)}`),
        },
      ]}
    />
  )
}
