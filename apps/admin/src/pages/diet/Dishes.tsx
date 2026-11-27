import { SimpleList } from '../../components/SimpleList'

export function Dishes() {
  return (
    <SimpleList
      title="餐品"
      path="/api/diet/dishes"
      createPath="/api/diet/dishes"
      queryKey="Dishes"
      perm="diet:dish:edit"
      columns={[{ title: "名称", dataIndex: "name" }, { title: "餐次", dataIndex: "mealCategory" }]}
      fields={[{ name: "name", label: "名称", required: true }, { name: "mealCategory", label: "餐次", required: true }]}
    />
  )
}
