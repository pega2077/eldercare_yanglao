import { SimpleList } from '../../components/SimpleList'

export function ExamItems() {
  return (
    <SimpleList
      title="体检项目"
      path="/api/eld/exam-items"
      createPath="/api/eld/exam-items"
      queryKey="ExamItems"
      perm="eld:exam:edit"
      columns={[{ title: "编码", dataIndex: "code" }, { title: "名称", dataIndex: "name" }]}
      fields={[{ name: "code", label: "编码", required: true }, { name: "name", label: "名称", required: true }]}
    />
  )
}
