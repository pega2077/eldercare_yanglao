import { SimpleList } from '../../components/SimpleList'

export function Dicts() {
  return (
    <SimpleList
      title="字典"
      path="/api/sys/dicts/types"
      createPath="/api/sys/dicts/types"
      queryKey="Dicts"
      perm="sys:user:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
