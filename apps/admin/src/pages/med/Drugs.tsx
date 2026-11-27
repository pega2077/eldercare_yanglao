import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Drugs() {
  return (
    <SimpleList
      title="药品"
      path="/api/med/drugs"
      createPath="/api/med/drugs"
      queryKey="Drugs"
      perm="med:drug:edit"
      viewCode="med:drug:view"
      module="med"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '单位', dataIndex: 'unit' }, { title: '警戒量', dataIndex: 'alertQty' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[
        { name: 'code', label: '编码', required: true },
        { name: 'name', label: '名称', required: true },
        { name: 'spec', label: '规格' },
        { name: 'unit', label: '单位', required: true },
        { name: 'alertQty', label: '警戒量' },
      ]}
      statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
      actions={[{
        label: '停用',
        perm: 'med:drug:edit',
        when: (row) => row.status !== 'disabled',
        run: (row) => apiSend('post', '/api/med/drugs', { id: row.id, code: row.code, name: row.name, unit: row.unit, status: 'disabled' }),
      }]}
    />
  )
}
