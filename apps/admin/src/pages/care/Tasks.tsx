import { SimpleList } from '../../components/SimpleList'

export function Tasks() {
  return (
    <SimpleList
      title="护理任务"
      path="/api/care/tasks"
      queryKey="Tasks"
      columns={[{ title: "日期", dataIndex: "scheduleDate" }, { title: "状态", dataIndex: "status" }]}
      fields={[{ name: "scheduleDate", label: "日期", required: true }, { name: "status", label: "状态", required: true }]}
    />
  )
}
