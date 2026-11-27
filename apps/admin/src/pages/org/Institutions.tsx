import { SimpleList } from '../../components/SimpleList'

export function Institutions() {
  return (
    <SimpleList
      title="机构"
      path="/api/orgs"
      createPath="/api/orgs"
      queryKey="Institutions"
      perm="org:institution:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }, { title: "类型", dataIndex: "orgType" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }, { name: "orgType", label: "类型", required: true }]}
    />
  )
}
