import { SimpleList } from '../../components/SimpleList'

export function Logs() {
  return (
    <SimpleList
      title="日志"
      path="/api/sys/logs"
      queryKey="Logs"
      columns={[{ title: "模块", dataIndex: "module" }, { title: "动作", dataIndex: "action" }, { title: "摘要", dataIndex: "summary" }]}
      fields={[{ name: "module", label: "模块", required: true }, { name: "action", label: "动作", required: true }, { name: "summary", label: "摘要", required: true }]}
    />
  )
}
