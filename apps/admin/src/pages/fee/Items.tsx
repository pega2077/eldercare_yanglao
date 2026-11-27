import { SimpleList } from '../../components/SimpleList'

export function Items() {
  return (
    <SimpleList
      title="收费项目"
      path="/api/fee/items"
      createPath="/api/fee/items"
      queryKey="Items"
      perm="fee:item:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }, { title: "类别", dataIndex: "category" }, { title: "周期", dataIndex: "chargeCycle" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }, { name: "category", label: "类别", required: true }, { name: "chargeCycle", label: "周期", required: true }]}
    />
  )
}
