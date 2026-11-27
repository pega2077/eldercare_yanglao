import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Checkbox, Modal, Space, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

interface PermissionRow { id: string; code: string; name: string; module: string }
interface RoleRow { id: string; rolePermissions?: { permissionId: string }[] }

export function Roles() {
  const client = useQueryClient()
  const permissions = useQuery({ queryKey: ['permissions'], queryFn: () => apiGet<PermissionRow[]>('/api/sys/permissions') })
  const [role, setRole] = useState<RoleRow | null>(null)
  const [checked, setChecked] = useState<string[]>([])
  const grouped = new Map<string, PermissionRow[]>()
  for (const item of permissions.data ?? []) {
    const list = grouped.get(item.module) ?? []
    list.push(item)
    grouped.set(item.module, list)
  }
  return (
    <>
      <SimpleList
        title="角色"
        path="/api/sys/roles"
        createPath="/api/sys/roles"
        editPath="/api/sys/roles"
        queryKey="Roles"
        perm="sys:role:create"
        viewCode="sys:role:view"
        module="sys"
        columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '数据范围', dataIndex: 'dataScope', dict: 'data_scope' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
        fields={[
          { name: 'code', label: '编码', required: true, when: 'create' },
          { name: 'name', label: '名称', required: true },
          { name: 'dataScope', label: '数据范围', required: true, kind: 'select', options: [{ value: 'self', label: '本人' }, { value: 'org', label: '本院' }, { value: 'group', label: '集团' }] },
          { name: 'remark', label: '备注' },
        ]}
        actions={[
          {
            label: '权限',
            perm: 'sys:role:edit',
            run: async (row) => {
              const current = row as unknown as RoleRow
              setRole(current)
              setChecked((current.rolePermissions ?? []).map((item) => item.permissionId))
            },
          },
          {
            label: '停用',
            perm: 'sys:role:edit',
            when: (row) => row.status !== 'disabled',
            run: (row) => apiSend('patch', `/api/sys/roles/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }),
          },
        ]}
      />
      <Modal title="角色权限" open={!!role} width={720} onCancel={() => setRole(null)} onOk={async () => {
        if (!role) return
        try {
          await apiSend('put', `/api/sys/roles/${role.id}/permissions`, { permissionIds: checked })
          message.success('权限已保存，相关用户下次请求即生效')
          setRole(null)
          await client.invalidateQueries({ queryKey: ['Roles'] })
        } catch (error) {
          message.error(error instanceof Error ? error.message : '保存失败')
        }
      }}>
        <Checkbox.Group value={checked} onChange={(values) => setChecked(values.map(String))} style={{ width: '100%' }}>
          {[...grouped.entries()].map(([module, items]) => (
            <div key={module} style={{ marginBottom: 12 }}>
              <div>{module}</div>
              <Space wrap>
                {items.map((item) => <Checkbox key={item.id} value={item.id}>{item.name}</Checkbox>)}
              </Space>
            </div>
          ))}
        </Checkbox.Group>
      </Modal>
    </>
  )
}
