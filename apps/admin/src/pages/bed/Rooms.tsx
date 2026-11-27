import { SimpleList } from '../../components/SimpleList'

export function Rooms() {
  return (
    <SimpleList
      title="房间"
      path="/api/bed/rooms"
      createPath="/api/bed/rooms"
      queryKey="Rooms"
      perm="bed:setting:edit"
      columns={[{ title: "楼层编号", dataIndex: "floorId" }, { title: "房号", dataIndex: "roomNo" }]}
      fields={[{ name: "floorId", label: "楼层编号", required: true }, { name: "roomNo", label: "房号", required: true }]}
    />
  )
}
