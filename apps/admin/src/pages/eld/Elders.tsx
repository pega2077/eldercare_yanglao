import { SimpleList } from '../../components/SimpleList'

export function Elders() {
  return (
    <SimpleList
      title="老人档案"
      path="/api/elders"
      createPath="/api/elders"
      queryKey="Elders"
      perm="eld:profile:create"
      columns={[{ title: "姓名", dataIndex: "name" }, { title: "待补原因", dataIndex: "missingContactReason" }]}
      fields={[{ name: "name", label: "姓名", required: true }, { name: "missingContactReason", label: "待补原因", required: true }]}
    />
  )
}
