import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function ExamItems() {
  return (
    <SimpleList
      title="体检项目"
      path="/api/eld/exam-items"
      createPath="/api/eld/exam-items"
      editPath="/api/eld/exam-items"
      queryKey="ExamItems"
      perm="eld:exam:edit"
      viewCode="eld:exam:view"
      module="eld"
      columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '单位', dataIndex: 'unit' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
      fields={[
        { name: 'code', label: '编码', required: true, when: 'create' },
        { name: 'name', label: '名称', required: true },
        { name: 'unit', label: '单位' },
        { name: 'refRange', label: '参考范围' },
      ]}
      statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
      actions={[
        {
          label: '停用',
          perm: 'eld:exam:edit',
          when: (row) => row.status !== 'disabled',
          run: (row) => apiSend('post', `/api/eld/exam-items/${String(row.id)}/disable`),
        },
        { label: '删除', perm: 'eld:exam:edit', danger: true, run: (row) => apiSend('delete', `/api/eld/exam-items/${String(row.id)}`) },
      ]}
    />
  )
}
