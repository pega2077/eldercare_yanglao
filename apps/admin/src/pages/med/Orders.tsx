import { SimpleList } from '../../components/SimpleList'

export function Orders() {
  return (
    <SimpleList
      title="用药单"
      path="/api/med/orders"
      queryKey="Orders"
      columns={[{ title: "单号", dataIndex: "orderNo" }, { title: "状态", dataIndex: "status" }]}
      fields={[{ name: "orderNo", label: "单号", required: true }, { name: "status", label: "状态", required: true }]}
    />
  )
}
