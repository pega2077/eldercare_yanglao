import { SimpleList } from '../../components/SimpleList'

export function Deliveries() {
  return (
    <SimpleList
      title="送餐"
      path="/api/diet/deliveries"
      queryKey="Deliveries"
      columns={[{ title: "日期", dataIndex: "deliveryDate" }, { title: "状态", dataIndex: "status" }]}
      fields={[{ name: "deliveryDate", label: "日期", required: true }, { name: "status", label: "状态", required: true }]}
    />
  )
}
