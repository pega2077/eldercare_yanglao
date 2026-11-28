import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

interface TaskRow { id: string; status: string; records?: { id: string }[] }

export function Tasks() {
  return (
    <SimpleList
      title="护理登记"
      path="/api/care/tasks"
      queryKey="Tasks"
      viewCode="care:task:execute"
      module="care"
      columns={[{ title: '日期', dataIndex: 'scheduleDate', kind: 'date' }, { title: '老人', dataIndex: 'elderName' }, { title: '状态', dataIndex: 'status', dict: 'task_status' }]}
      fields={[]}
      actions={[
        { label: '完成', perm: 'care:task:execute', when: (row) => row.status === 'pending', run: (row) => apiSend('post', `/api/care/tasks/${String(row.id)}/complete`, {}) },
        {
          label: '跳过',
          perm: 'care:task:execute',
          when: (row) => row.status === 'pending',
          run: async (row) => {
            const reason = window.prompt('未执行原因')
            if (!reason) return
            await apiSend('post', `/api/care/tasks/${String(row.id)}/skip`, { reason })
          },
        },
        {
          label: '更正',
          perm: 'care:plan:edit',
          when: (row) => (((row as unknown) as TaskRow).records ?? []).length > 0,
          run: async (row) => {
            const record = ((row as unknown) as TaskRow).records?.[0]
            const reason = window.prompt('更正原因')
            if (!record || !reason) return
            await apiSend('post', `/api/care/records/${record.id}/correct`, { reason })
          },
        },
      ]}
    />
  )
}
