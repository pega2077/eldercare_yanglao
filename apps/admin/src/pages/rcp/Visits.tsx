import { SimpleList } from '../../components/SimpleList'

export function Visits() {
  return (
    <SimpleList
      title="来访登记"
      path="/api/rcp/visits"
      createPath="/api/rcp/visits"
      queryKey="Visits"
      perm="rcp:visit:create"
      columns={[{ title: "访客", dataIndex: "visitorName" }, { title: "到达时间", dataIndex: "arriveAt" }]}
      fields={[{ name: "visitorName", label: "访客", required: true }, { name: "arriveAt", label: "到达时间", required: true }]}
    />
  )
}
