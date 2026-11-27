import { SimpleList } from '../../components/SimpleList'

export function Drugs() {
  return (
    <SimpleList
      title="药品"
      path="/api/med/drugs"
      createPath="/api/med/drugs"
      queryKey="Drugs"
      perm="med:drug:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
