import { SimpleList } from '../../components/SimpleList'

export function Plans() {
  return (
    <SimpleList
      title="护理计划"
      path="/api/care/plans"
      createPath="/api/care/plans"
      queryKey="Plans"
      perm="care:plan:edit"
      columns={[{ title: "入住编号", dataIndex: "admissionId" }, { title: "生效日", dataIndex: "effectiveFrom" }]}
      fields={[{ name: "admissionId", label: "入住编号", required: true }, { name: "effectiveFrom", label: "生效日", required: true }]}
    />
  )
}
