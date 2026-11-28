import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Deliveries() {
  return (
    <SimpleList
      title="送餐"
      path="/api/diet/deliveries"
      queryKey="Deliveries"
      viewCode="diet:delivery:sign"
      module="diet"
      columns={[{ title: '老人', dataIndex: 'elderName' }, { title: '状态', dataIndex: 'status', dict: 'delivery_status' }]}
      fields={[]}
      actions={['delivered', 'refused', 'undelivered'].map((status) => ({
        label: status === 'delivered' ? '签收' : status === 'refused' ? '拒收' : '未送达',
        perm: 'diet:delivery:sign',
        run: (row: Record<string, unknown>) => apiSend('post', `/api/diet/deliveries/${String(row.id)}/sign`, { status }),
      }))}
    />
  )
}
