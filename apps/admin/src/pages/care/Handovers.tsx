import { SimpleList } from '../../components/SimpleList'

export function Handovers() {
  return (
    <SimpleList
      title="交接班"
      path="/api/care/handovers"
      queryKey="Handovers"
      columns={[{ title: "日期", dataIndex: "shiftDate" }, { title: "状态", dataIndex: "status" }]}
      fields={[{ name: "shiftDate", label: "日期", required: true }, { name: "status", label: "状态", required: true }]}
    />
  )
}
