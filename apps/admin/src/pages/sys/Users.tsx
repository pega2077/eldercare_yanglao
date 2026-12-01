import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Input, Modal, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

interface OrgRow { id: string; name: string }
interface RoleRow { id: string; name: string }

export function Users() {
  const client = useQueryClient()
  const orgs = useQuery({ queryKey: ['org-options'], queryFn: () => apiGet<OrgRow[]>('/api/orgs') })
  const roles = useQuery({ queryKey: ['role-options'], queryFn: () => apiGet<RoleRow[]>('/api/sys/roles') })
  const [resetId, setResetId] = useState('')
  const [password, setPassword] = useState('')
  return (
    <>
      <SimpleList
        title="用户"
        path="/api/sys/users"
        createPath="/api/sys/users"
        editPath="/api/sys/users"
        queryKey="Users"
        perm="sys:user:create"
        viewCode="sys:user:view"
        module="sys"
        serverPage
        columns={[{ title: '用户名', dataIndex: 'username' }, { title: '姓名', dataIndex: 'displayName' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
        fields={[
          { name: 'username', label: '用户名', required: true, when: 'create' },
          { name: 'password', label: '密码', required: true, kind: 'password', when: 'create' },
          { name: 'displayName', label: '姓名', required: true },
          { name: 'employeeId', label: '员工', kind: 'employee' },
          { name: 'defaultOrgId', label: '默认机构', kind: 'select', options: (orgs.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
          { name: 'orgIds', label: '机构', required: true, kind: 'multi', when: 'create', options: (orgs.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
          { name: 'roleIds', label: '角色', kind: 'multi', when: 'create', options: (roles.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
        ]}
        prepare={(values, editing) => ({
          ...values,
          ...(editing ? {} : { orgIds: values.orgIds ?? [], roleIds: values.roleIds ?? [] }),
        })}
        statusOptions={[{ value: 'enabled', label: '启用' }, { value: 'disabled', label: '停用' }]}
        actions={[
          {
            label: '停用',
            perm: 'sys:user:edit',
            when: (row) => row.status === 'enabled',
            run: (row) => apiSend('patch', `/api/sys/users/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
          },
          {
            label: '重置口令',
            perm: 'sys:user:edit',
            run: async (row) => { setResetId(String(row.id)) },
          },
        ]}
      />
      <Modal title="重置口令" open={!!resetId} onCancel={() => setResetId('')} onOk={async () => {
        try {
          await apiSend('post', `/api/sys/users/${resetId}/reset-password`, { password })
          message.success('口令已重置')
          setResetId('')
          setPassword('')
          await client.invalidateQueries({ queryKey: ['Users'] })
        } catch (error) {
          message.error(error instanceof Error ? error.message : '重置失败')
        }
      }}>
        <Input.Password value={password} onChange={(event) => setPassword(event.target.value)} placeholder="新口令" />
      </Modal>
    </>
  )
}
