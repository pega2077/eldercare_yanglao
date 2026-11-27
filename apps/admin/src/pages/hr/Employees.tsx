import { SimpleList } from '../../components/SimpleList'

export function Employees() {
  return (
    <SimpleList
      title="员工"
      path="/api/hr/employees"
      createPath="/api/hr/employees"
      queryKey="Employees"
      perm="hr:employee:create"
      columns={[{ title: "工号", dataIndex: "empNo" }, { title: "姓名", dataIndex: "name" }]}
      fields={[{ name: "empNo", label: "工号", required: true }, { name: "name", label: "姓名", required: true }]}
    />
  )
}
