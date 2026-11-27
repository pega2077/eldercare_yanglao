import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Handovers() {
  return (
    <SimpleList
      title="交接班"
      path="/api/care/handovers"
      createPath="/api/care/handovers"
      queryKey="Handovers"
      perm="care:handover:create"
      viewCode="care:handover:view"
      module="care"
      prepare={(values) => ({
        shiftDate: values.shiftDate,
        fromShiftId: values.fromShiftId,
        toShiftId: values.toShiftId,
        fromEmployeeId: values.fromEmployeeId,
        toEmployeeId: values.toEmployeeId,
        summary: values.summary,
        items: [{ itemType: 'note', content: String(values.content ?? values.summary ?? '交接') }],
      })}
      columns={[{ title: '日期', dataIndex: 'shiftDate', kind: 'date' }, { title: '摘要', dataIndex: 'summary' }, { title: '状态', dataIndex: 'status', dict: 'handover_status' }]}
      fields={[
        { name: 'shiftDate', label: '日期', required: true, kind: 'date' },
        { name: 'fromShiftId', label: '交班班次', required: true },
        { name: 'toShiftId', label: '接班班次', required: true },
        { name: 'fromEmployeeId', label: '交班人', required: true, kind: 'employee' },
        { name: 'toEmployeeId', label: '接班人', required: true, kind: 'employee' },
        { name: 'summary', label: '摘要' },
        { name: 'content', label: '交接内容', required: true, kind: 'textarea' },
      ]}
      actions={[{
        label: '确认',
        perm: 'care:handover:edit',
        when: (row) => row.status !== 'confirmed',
        run: (row) => apiSend('post', `/api/care/handovers/${String(row.id)}/confirm`),
      }]}
    />
  )
}
