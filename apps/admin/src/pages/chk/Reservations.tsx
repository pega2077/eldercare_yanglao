import { SimpleList } from '../../components/SimpleList'

export function Reservations() {
  return (
    <SimpleList
      title="入住预约"
      path="/api/chk/reservations"
      createPath="/api/chk/reservations"
      queryKey="Reservations"
      perm="chk:reservation:create"
      columns={[{ title: "老人", dataIndex: "elderName" }, { title: "电话", dataIndex: "phone" }]}
      fields={[{ name: "elderName", label: "老人", required: true }, { name: "phone", label: "电话", required: true }]}
    />
  )
}
