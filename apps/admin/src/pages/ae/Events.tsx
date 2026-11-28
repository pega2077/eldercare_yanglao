import { useQuery } from '@tanstack/react-query'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Events() {
  const types = useQuery({ queryKey: ['AeTypes'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/ae/types') })
  return (
    <SimpleList
      title="不良事件"
      path="/api/ae/events"
      createPath="/api/ae/events"
      queryKey="Events"
      perm="ae:event:create"
      viewCode="ae:event:view"
      module="ae"
      serverPage
      columns={[{ title: '单号', dataIndex: 'eventNo' }, { title: '老人', dataIndex: 'elderName' }, { title: '时间', dataIndex: 'occurAt', kind: 'datetime' }, { title: '经过', dataIndex: 'description' }, { title: '状态', dataIndex: 'status', dict: 'ae_status' }]}
      fields={[
        { name: 'eventTypeId', label: '类型', required: true, kind: 'select', options: (types.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
        { name: 'elderId', label: '老人', kind: 'elder' },
        { name: 'occurAt', label: '发生时间', required: true, kind: 'datetime' },
        { name: 'description', label: '经过', required: true, kind: 'textarea' },
      ]}
      statusOptions={[{ value: 'reported', label: '待接手' }, { value: 'following', label: '跟进中' }, { value: 'closed', label: '已关闭' }]}
      actions={[
        {
          label: '跟进',
          perm: 'ae:event:edit',
          when: (row) => row.status === 'reported' || row.status === 'following',
          run: async (row) => {
            const action = window.prompt('跟进措施')
            if (!action) return
            await apiSend('post', `/api/ae/events/${String(row.id)}/follow`, { action })
          },
        },
        {
          label: '关闭',
          perm: 'ae:event:close',
          when: (row) => row.status !== 'closed',
          run: async (row) => {
            const result = window.prompt('关闭结果')
            if (!result) return
            await apiSend('post', `/api/ae/events/${String(row.id)}/close`, { result })
          },
        },
        {
          label: '重开',
          perm: 'ae:event:reopen',
          when: (row) => row.status === 'closed',
          run: async (row) => {
            const reason = window.prompt('重开原因')
            if (!reason) return
            await apiSend('post', `/api/ae/events/${String(row.id)}/reopen`, { reason })
          },
        },
      ]}
    />
  )
}
