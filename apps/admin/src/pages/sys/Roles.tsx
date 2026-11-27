import { SimpleList } from '../../components/SimpleList'

export function Roles() {
  return (
    <SimpleList
      title="角色"
      path="/api/sys/roles"
      createPath="/api/sys/roles"
      queryKey="Roles"
      perm="sys:role:create"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }, { title: "数据范围", dataIndex: "dataScope" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }, { name: "dataScope", label: "数据范围", required: true }]}
    />
  )
}
