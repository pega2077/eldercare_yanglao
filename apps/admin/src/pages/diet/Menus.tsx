import { SimpleList } from '../../components/SimpleList'

export function Menus() {
  return (
    <SimpleList
      title="配餐"
      path="/api/diet/menus"
      createPath="/api/diet/menus"
      queryKey="Menus"
      perm="diet:menu:edit"
      columns={[{ title: "日期", dataIndex: "menuDate" }, { title: "餐次", dataIndex: "mealType" }]}
      fields={[{ name: "menuDate", label: "日期", required: true }, { name: "mealType", label: "餐次", required: true }]}
    />
  )
}
