import { SimpleList } from '../../components/SimpleList'

export function Shifts() {
  return (
    <SimpleList
      title="班次"
      path="/api/care/shifts"
      createPath="/api/care/shifts"
      queryKey="Shifts"
      perm="care:schedule:edit"
      columns={[{ title: "名称", dataIndex: "name" }, { title: "开始", dataIndex: "startTime" }, { title: "结束", dataIndex: "endTime" }]}
      fields={[{ name: "name", label: "名称", required: true }, { name: "startTime", label: "开始", required: true }, { name: "endTime", label: "结束", required: true }]}
    />
  )
}
