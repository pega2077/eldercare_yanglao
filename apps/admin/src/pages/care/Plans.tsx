import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Select, Tabs, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { apiGet, apiSend } from '../../api'
import { readDate } from '../../components/display'
import { SimpleList } from '../../components/SimpleList'

export function Plans() {
  const client = useQueryClient()
  const items = useQuery({ queryKey: ['care-items'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/care/items') })
  const levels = useQuery({ queryKey: ['care-levels'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/care/levels') })
  return (
    <Tabs items={[
      {
        key: 'level',
        label: '护理等级',
        children: (
          <SimpleList
            title="护理等级"
            path="/api/care/levels"
            createPath="/api/care/levels"
            editPath="/api/care/levels"
            queryKey="care-levels"
            perm="care:plan:edit"
            viewCode="care:plan:view"
            module="care"
            columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
            fields={[
              { name: 'code', label: '编码', required: true, when: 'create' },
              { name: 'name', label: '名称', required: true },
              { name: 'description', label: '说明' },
            ]}
            actions={[
              { label: '停用', perm: 'care:plan:edit', when: (row) => row.status !== 'disabled', run: (row) => apiSend('patch', `/api/care/levels/${String(row.id)}`, { version: Number(row.version), status: 'disabled' }) },
              { label: '删除', perm: 'care:plan:edit', danger: true, run: (row) => apiSend('delete', `/api/care/levels/${String(row.id)}`) },
            ]}
          />
        ),
      },
      {
        key: 'item',
        label: '护理项目',
        children: (
          <SimpleList
            title="护理项目"
            path="/api/care/items"
            createPath="/api/care/items"
            editPath="/api/care/items"
            queryKey="care-items"
            perm="care:plan:edit"
            viewCode="care:plan:view"
            module="care"
            columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '计费', dataIndex: 'chargeable', kind: 'bool' }]}
            fields={[
              { name: 'code', label: '编码', required: true, when: 'create' },
              { name: 'name', label: '名称', required: true },
              { name: 'chargeable', label: '计费', kind: 'switch' },
            ]}
            actions={[{ label: '删除', perm: 'care:plan:edit', danger: true, run: (row) => apiSend('delete', `/api/care/items/${String(row.id)}`) }]}
          />
        ),
      },
      {
        key: 'plan',
        label: '护理计划',
        children: (
          <>
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { admissionId: string; effectiveFrom: Dayjs; careLevelId?: string; careItemId: string }) => {
              await apiSend('post', '/api/care/plans', {
                admissionId: values.admissionId,
                effectiveFrom: readDate(values.effectiveFrom),
                careLevelId: values.careLevelId,
                items: [{ careItemId: values.careItemId }],
              })
              message.success('已保存计划')
              await client.invalidateQueries({ queryKey: ['care-plans'] })
            }}>
              <Form.Item name="admissionId" rules={[{ required: true }]}><Input placeholder="入住编号" /></Form.Item>
              <Form.Item name="careLevelId">
                <Select allowClear style={{ width: 140 }} placeholder="护理等级" options={(levels.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              </Form.Item>
              <Form.Item name="careItemId" rules={[{ required: true }]}>
                <Select style={{ width: 160 }} placeholder="护理项目" options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              </Form.Item>
              <Form.Item name="effectiveFrom" rules={[{ required: true, message: '请选择生效日期' }]}><DatePicker allowClear /></Form.Item>
              <Button type="primary" htmlType="submit">保存</Button>
            </Form>
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { admissionId: string; careItemId: string; quantity: string }) => {
              await apiSend('post', '/api/care/service-records', { ...values, chargeable: true })
              message.success('已登记计费服务')
            }}>
              <Form.Item name="admissionId" rules={[{ required: true }]}><Input placeholder="入住编号" /></Form.Item>
              <Form.Item name="careItemId" rules={[{ required: true }]}>
                <Select style={{ width: 160 }} placeholder="计费项目" options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              </Form.Item>
              <Form.Item name="quantity" rules={[{ required: true }]}><Input placeholder="数量/金额" /></Form.Item>
              <Button htmlType="submit">计费登记</Button>
            </Form>
            <SimpleList
              title="计划列表"
              path="/api/care/plans"
              queryKey="care-plans"
              viewCode="care:plan:view"
              module="care"
              keyword={false}
              columns={[{ title: '入住', dataIndex: 'admissionId' }, { title: '生效', dataIndex: 'effectiveFrom', kind: 'date' }, { title: '状态', dataIndex: 'status', labels: { draft: '草稿', active: '生效中' } }]}
              fields={[]}
              actions={[{ label: '发布', perm: 'care:plan:edit', when: (row) => row.status !== 'active', run: (row) => apiSend('post', `/api/care/plans/${String(row.id)}/publish`) }]}
            />
          </>
        ),
      },
    ]} />
  )
}
