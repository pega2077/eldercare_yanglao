import { SimpleList } from '../../components/SimpleList'

export function Analysis() {
  return (
    <SimpleList
      title="事故分析"
      path="/api/ae/stats"
      queryKey="Analysis"
      columns={[{ title: "编号", dataIndex: "id" }]}
      fields={[]}
    />
  )
}
