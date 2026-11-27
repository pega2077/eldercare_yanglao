import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Dishes() {
  return (
    <SimpleList
      title="菜品"
      path="/api/diet/dishes"
      createPath="/api/diet/dishes"
      editPath="/api/diet/dishes"
      queryKey="Dishes"
      perm="diet:dish:edit"
      viewCode="diet:dish:view"
      module="diet"
      columns={[{ title: '名称', dataIndex: 'name' }, { title: '餐别', dataIndex: 'mealCategory', dict: 'meal_type' }, { title: '价格', dataIndex: 'price' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[{ name: 'name', label: '名称', required: true }, { name: 'mealCategory', label: '餐别' }, { name: 'price', label: '价格' }]}
      actions={[
        {
          label: '停用',
          perm: 'diet:dish:edit',
          when: (row) => row.status !== 'disabled',
          run: (row) => apiSend('patch', `/api/diet/dishes/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
        },
        { label: '删除', perm: 'diet:dish:edit', danger: true, run: (row) => apiSend('delete', `/api/diet/dishes/${String(row.id)}`) },
      ]}
    />
  )
}
