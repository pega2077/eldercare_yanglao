import { useNavigate } from 'react-router-dom'
import { SimpleList } from '../../components/SimpleList'

export function Elders() {
  const navigate = useNavigate()
  return (
    <SimpleList
      title="老人档案"
      path="/api/elders"
      createPath="/api/elders"
      queryKey="Elders"
      perm="eld:profile:create"
      viewCode="eld:profile:view"
      module="eld"
      serverPage
      columns={[{ title: '档案号', dataIndex: 'archiveNo' }, { title: '姓名', dataIndex: 'name' }, { title: '电话', dataIndex: 'phone' }, { title: '状态', dataIndex: 'status', dict: 'elder_status' }]}
      fields={[
        { name: 'name', label: '姓名', required: true },
        { name: 'gender', label: '性别', kind: 'select', options: [{ value: 'male', label: '男' }, { value: 'female', label: '女' }] },
        { name: 'idCard', label: '证件号' },
        { name: 'phone', label: '电话' },
        { name: 'emergencyName', label: '紧急联系人' },
        { name: 'emergencyPhone', label: '联系人电话' },
        { name: 'missingContactReason', label: '待补原因' },
      ]}
      actions={[{ label: '详情', run: async (row) => { navigate(`/eld/elders/${String(row.id)}`) } }]}
    />
  )
}
