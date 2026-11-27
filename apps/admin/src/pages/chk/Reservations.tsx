import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Reservations() {
  return (
    <SimpleList
      title="入住预约"
      path="/api/chk/reservations"
      createPath="/api/chk/reservations"
      queryKey="Reservations"
      perm="chk:reservation:create"
      viewCode="chk:reservation:view"
      module="chk"
      serverPage
      columns={[{ title: '单号', dataIndex: 'reservationNo' }, { title: '老人', dataIndex: 'elderName' }, { title: '电话', dataIndex: 'phone' }, { title: '状态', dataIndex: 'status', dict: 'reservation_status' }]}
      fields={[
        { name: 'elderName', label: '老人姓名', required: true },
        { name: 'phone', label: '电话' },
        { name: 'contactName', label: '联系人' },
        { name: 'expectedDate', label: '预计日期', kind: 'date' },
        { name: 'remark', label: '备注' },
      ]}
      actions={[{
        label: '取消',
        perm: 'chk:reservation:edit',
        danger: true,
        when: (row) => row.status !== 'cancelled' && row.status !== 'admitted',
        run: (row) => apiSend('post', `/api/chk/reservations/${String(row.id)}/cancel`),
      }]}
    />
  )
}
