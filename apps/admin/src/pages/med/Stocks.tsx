import { SimpleList } from '../../components/SimpleList'

export function Stocks() {
  return (
    <SimpleList
      title="库存"
      path="/api/med/stocks"
      queryKey="Stocks"
      columns={[{ title: "药品", dataIndex: "drugId" }, { title: "批次", dataIndex: "batchNo" }, { title: "数量", dataIndex: "qty" }]}
      fields={[{ name: "drugId", label: "药品", required: true }, { name: "batchNo", label: "批次", required: true }, { name: "qty", label: "数量", required: true }]}
    />
  )
}
