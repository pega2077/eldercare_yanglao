import { SimpleList } from '../../components/SimpleList'

export function Positions() {
  return (
    <SimpleList
      title="岗位"
      path="/api/hr/positions"
      createPath="/api/hr/positions"
      queryKey="Positions"
      perm="hr:position:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
