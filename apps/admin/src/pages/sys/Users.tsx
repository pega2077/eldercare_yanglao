import { SimpleList } from '../../components/SimpleList'

export function Users() {
  return (
    <SimpleList
      title="用户"
      path="/api/sys/users"
      createPath="/api/sys/users"
      queryKey="Users"
      perm="sys:user:create"
      columns={[{ title: "用户名", dataIndex: "username" }, { title: "密码", dataIndex: "password" }, { title: "姓名", dataIndex: "displayName" }]}
      fields={[{ name: "username", label: "用户名", required: true }, { name: "password", label: "密码", required: true }, { name: "displayName", label: "姓名", required: true }]}
    />
  )
}
