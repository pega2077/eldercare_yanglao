import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Shifts() {
  return (
    <SimpleList
      title="班次"
      path="/api/care/shifts"
      createPath="/api/care/shifts"
      editPath="/api/care/shifts"
      queryKey="Shifts"
      perm="care:schedule:edit"
      viewCode="care:schedule:view"
      module="care"
      columns={[{ title: '名称', dataIndex: 'name' }, { title: '开始', dataIndex: 'startTime', kind: 'time' }, { title: '结束', dataIndex: 'endTime', kind: 'time' }]}
      fields={[
        { name: 'name', label: '名称', required: true },
        { name: 'startTime', label: '开始时间', required: true, kind: 'time' },
        { name: 'endTime', label: '结束时间', required: true, kind: 'time' },
        { name: 'crossMidnight', label: '跨日', kind: 'switch' },
      ]}
      actions={[{ label: '删除', perm: 'care:schedule:edit', danger: true, run: (row) => apiSend('delete', `/api/care/shifts/${String(row.id)}`) }]}
    />
  )
}
