import { SimpleList } from '../../components/SimpleList'

export function Scales() {
  return (
    <SimpleList
      title="评估量表"
      path="/api/chk/scales"
      createPath="/api/chk/scales"
      queryKey="Scales"
      perm="chk:assess:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
