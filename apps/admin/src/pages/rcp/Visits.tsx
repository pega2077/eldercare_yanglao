import { SimpleList } from '../../components/SimpleList'

export function Visits() {
  return (
    <SimpleList
      title="来访登记"
      path="/api/rcp/visits"
      createPath="/api/rcp/visits"
      editPath="/api/rcp/visits"
      queryKey="Visits"
      perm="rcp:visit:create"
      viewCode="rcp:visit:view"
      module="rcp"
      serverPage
      columns={[{ title: '单号', dataIndex: 'visitNo' }, { title: '来访人', dataIndex: 'visitorName' }, { title: '到达', dataIndex: 'arriveAt', kind: 'datetime' }, { title: '离开', dataIndex: 'leaveAt', kind: 'datetime' }]}
      fields={[
        { name: 'visitorName', label: '来访人', required: true, when: 'create' },
        { name: 'arriveAt', label: '到达时间', required: true, kind: 'datetime', when: 'create' },
        { name: 'leaveAt', label: '离开时间', kind: 'datetime' },
        { name: 'purpose', label: '事由', when: 'create' },
      ]}
    />
  )
}
