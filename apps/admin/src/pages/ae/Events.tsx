import { SimpleList } from '../../components/SimpleList'

export function Events() {
  return (
    <SimpleList
      title="不良事件"
      path="/api/ae/events"
      createPath="/api/ae/events"
      queryKey="Events"
      perm="ae:event:create"
      columns={[{ title: "类型", dataIndex: "eventTypeId" }, { title: "发生时间", dataIndex: "occurAt" }, { title: "经过", dataIndex: "description" }]}
      fields={[{ name: "eventTypeId", label: "类型", required: true }, { name: "occurAt", label: "发生时间", required: true }, { name: "description", label: "经过", required: true }]}
    />
  )
}
