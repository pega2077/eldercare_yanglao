import { SimpleList } from '../../components/SimpleList'
import { apiSend } from '../../api'

export function Institutions() {
  return (
    <SimpleList
      title="机构"
      path="/api/orgs"
      editPath="/api/orgs"
      createPath="/api/orgs"
      queryKey="Institutions"
      perm="org:institution:edit"
      viewCode="org:institution:view"
      module="org"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '类型', dataIndex: 'orgType', labels: { group: '集团', institution: '机构' } }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[
        { name: 'code', label: '编码', required: true, when: 'create' },
        { name: 'name', label: '名称', required: true },
        { name: 'orgType', label: '类型', required: true, kind: 'select', when: 'create', options: [{ value: 'institution', label: '机构' }] },
        { name: 'shortName', label: '简称' },
        { name: 'contactName', label: '联系人' },
        { name: 'phone', label: '电话' },
        { name: 'address', label: '地址' },
      ]}
      statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
      actions={[{
        label: '停用',
        perm: 'org:institution:edit',
        danger: true,
        when: (row) => row.status === 'enabled' && row.orgType !== 'group',
        run: (row) => apiSend('patch', `/api/orgs/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
      }]}
    />
  )
}
