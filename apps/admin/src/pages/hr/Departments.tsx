import { SimpleList } from '../../components/SimpleList'

export function Departments() {
  return (
    <SimpleList
      title="部门"
      path="/api/hr/departments"
      createPath="/api/hr/departments"
      queryKey="Departments"
      perm="hr:department:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
