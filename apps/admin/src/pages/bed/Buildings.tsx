import { SimpleList } from '../../components/SimpleList'

export function Buildings() {
  return (
    <SimpleList
      title="楼栋"
      path="/api/bed/buildings"
      createPath="/api/bed/buildings"
      queryKey="Buildings"
      perm="bed:setting:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
