import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Leaves() {
  return (
    <SimpleList
      title="老人请假"
      path="/api/care/leaves"
      createPath="/api/care/leaves"
      queryKey="Leaves"
      perm="care:leave:create"
      viewCode="care:leave:view"
      module="care"
      columns={[{ title: '入住', dataIndex: 'admissionId' }, { title: '开始', dataIndex: 'startAt', kind: 'datetime' }, { title: '保床', dataIndex: 'keepBed', kind: 'bool' }, { title: '状态', dataIndex: 'status', dict: 'leave_status' }]}
      fields={[
        { name: 'admissionId', label: '入住编号', required: true },
        { name: 'startAt', label: '开始时间', required: true, kind: 'datetime' },
        { name: 'expectedReturnAt', label: '预计返院', kind: 'datetime' },
        { name: 'keepBed', label: '保留床位', kind: 'switch' },
        { name: 'reason', label: '原因' },
      ]}
      actions={[{
        label: '返院',
        perm: 'care:leave:edit',
        when: (row) => row.status !== 'returned',
        run: (row) => apiSend('post', `/api/care/leaves/${String(row.id)}/return`),
      }]}
    />
  )
}
