import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Consultations() {
  return (
    <SimpleList
      title="接待登记"
      path="/api/rcp/consultations"
      createPath="/api/rcp/consultations"
      editPath="/api/rcp/consultations"
      queryKey="Consultations"
      perm="rcp:consult:create"
      viewCode="rcp:consult:view"
      module="rcp"
      serverPage
      columns={[
        { title: '单号', dataIndex: 'consultNo' },
        { title: '咨询人', dataIndex: 'consultantName' },
        { title: '老人', dataIndex: 'elderName' },
        { title: '下次回访', dataIndex: 'nextContactAt', kind: 'datetime' },
        { title: '停止联系', dataIndex: 'stopContact', kind: 'bool' },
      ]}
      fields={[
        { name: 'consultantName', label: '咨询人', required: true, when: 'create' },
        { name: 'phone', label: '电话', when: 'create' },
        { name: 'elderName', label: '老人姓名', when: 'create' },
        { name: 'nextContactAt', label: '下次回访时间', kind: 'datetime' },
        { name: 'stopContact', label: '停止联系', kind: 'switch' },
        { name: 'remark', label: '备注', kind: 'textarea' },
      ]}
      actions={[{
        label: '转入住预约',
        perm: 'rcp:consult:edit',
        run: (row) => apiSend('post', `/api/rcp/consultations/${String(row.id)}/to-reservation`),
      }]}
    />
  )
}
