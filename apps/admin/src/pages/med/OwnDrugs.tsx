import { SimpleList } from '../../components/SimpleList'

export function OwnDrugs() {
  return (
    <SimpleList
      title="自带药"
      path="/api/med/own-drugs"
      createPath="/api/med/own-drugs"
      queryKey="OwnDrugs"
      perm="med:own:create"
      columns={[{ title: "老人", dataIndex: "elderId" }, { title: "药品", dataIndex: "drugName" }, { title: "数量", dataIndex: "qty" }]}
      fields={[{ name: "elderId", label: "老人", required: true }, { name: "drugName", label: "药品", required: true }, { name: "qty", label: "数量", required: true }]}
    />
  )
}
