import { SimpleList } from '../../components/SimpleList'

export function Schedules() {
  return (
    <SimpleList
      title="排班"
      path="/api/care/schedules"
      createPath="/api/care/schedules"
      queryKey="Schedules"
      perm="care:schedule:edit"
      columns={[{ title: "日期", dataIndex: "scheduleDate" }, { title: "班次", dataIndex: "shiftId" }, { title: "员工", dataIndex: "employeeId" }]}
      fields={[{ name: "scheduleDate", label: "日期", required: true }, { name: "shiftId", label: "班次", required: true }, { name: "employeeId", label: "员工", required: true }]}
    />
  )
}
