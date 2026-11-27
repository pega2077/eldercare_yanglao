import { SimpleList } from '../../components/SimpleList'

export function Consultations() {
  return (
    <SimpleList
      title="接待登记"
      path="/api/rcp/consultations"
      createPath="/api/rcp/consultations"
      queryKey="Consultations"
      perm="rcp:consult:create"
      columns={[{ title: "咨询人", dataIndex: "consultantName" }, { title: "老人", dataIndex: "elderName" }]}
      fields={[{ name: "consultantName", label: "咨询人", required: true }, { name: "elderName", label: "老人", required: true }]}
    />
  )
}
