import { SimpleList } from '../../components/SimpleList'

export function Types() {
  return (
    <SimpleList
      title="事件类型"
      path="/api/ae/types"
      createPath="/api/ae/types"
      queryKey="Types"
      perm="ae:type:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
