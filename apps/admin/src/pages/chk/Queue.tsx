import { SimpleList } from '../../components/SimpleList'

export function Queue() {
  return (
    <SimpleList
      title="候住队列"
      path="/api/chk/queue"
      queryKey="Queue"
      columns={[{ title: "序号", dataIndex: "queueNo" }, { title: "状态", dataIndex: "status" }]}
      fields={[{ name: "queueNo", label: "序号", required: true }, { name: "status", label: "状态", required: true }]}
    />
  )
}
