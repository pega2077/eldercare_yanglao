import { SimpleList } from '../../components/SimpleList'

export function Deposits() {
  return (
    <SimpleList
      title="押金"
      path="/api/fee/deposits"
      queryKey="Deposits"
      columns={[{ title: "入住", dataIndex: "admissionId" }, { title: "余额", dataIndex: "amountBalance" }]}
      fields={[{ name: "admissionId", label: "入住", required: true }, { name: "amountBalance", label: "余额", required: true }]}
    />
  )
}
