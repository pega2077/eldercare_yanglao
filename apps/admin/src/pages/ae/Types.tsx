import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Types() {
  return (
    <SimpleList
      title="事件类型"
      path="/api/ae/types"
      createPath="/api/ae/types"
      queryKey="AeTypes"
      perm="ae:type:edit"
      viewCode="ae:type:view"
      module="ae"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[{ name: 'code', label: '编码', required: true }, { name: 'name', label: '名称', required: true }, { name: 'defaultSeverity', label: '默认程度' }]}
      actions={[{
        label: '停用',
        perm: 'ae:type:edit',
        when: (row) => row.status !== 'disabled',
        run: (row) => apiSend('post', '/api/ae/types', { id: row.id, code: row.code, name: row.name, status: 'disabled' }),
      }]}
    />
  )
}
