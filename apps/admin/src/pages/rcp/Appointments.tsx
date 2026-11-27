import { SimpleList } from '../../components/SimpleList'

export function Appointments() {
  return (
    <SimpleList
      title="参观预约"
      path="/api/rcp/appointments"
      createPath="/api/rcp/appointments"
      queryKey="Appointments"
      perm="rcp:appt:create"
      columns={[{ title: "访客", dataIndex: "visitorName" }, { title: "类型", dataIndex: "apptType" }, { title: "日期", dataIndex: "apptDate" }]}
      fields={[{ name: "visitorName", label: "访客", required: true }, { name: "apptType", label: "类型", required: true }, { name: "apptDate", label: "日期", required: true }]}
    />
  )
}
