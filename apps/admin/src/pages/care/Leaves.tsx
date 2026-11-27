import { SimpleList } from '../../components/SimpleList'

export function Leaves() {
  return (
    <SimpleList
      title="请假"
      path="/api/care/leaves"
      createPath="/api/care/leaves"
      queryKey="Leaves"
      perm="care:leave:create"
      columns={[{ title: "入住编号", dataIndex: "admissionId" }, { title: "开始时间", dataIndex: "startAt" }]}
      fields={[{ name: "admissionId", label: "入住编号", required: true }, { name: "startAt", label: "开始时间", required: true }]}
    />
  )
}
