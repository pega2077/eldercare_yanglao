import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Select, Table, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'
import { SimpleList } from '../../components/SimpleList'

interface FeeItem { id: string; name: string }
interface Standard { id: string; price: string; effectiveFrom: string; feeItemId: string }

export function Items() {
  const client = useQueryClient()
  const items = useQuery({ queryKey: ['fee-items'], queryFn: () => apiGet<FeeItem[]>('/api/fee/items') })
  const standards = useQuery({ queryKey: ['fee-standards'], queryFn: () => apiGet<Standard[]>('/api/fee/standards') })
  const levels = useQuery({ queryKey: ['care-levels'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/care/levels') })
  const roomTypes = useQuery({ queryKey: ['room-types'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/room-types') })
  return (
    <div>
      <SimpleList
        title="收费项目"
        path="/api/fee/items"
        createPath="/api/fee/items"
        editPath="/api/fee/items"
        queryKey="fee-items"
        perm="fee:item:edit"
        viewCode="fee:item:view"
        module="fee"
        columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '类别', dataIndex: 'category', dict: 'fee_category' }, { title: '周期', dataIndex: 'chargeCycle', dict: 'charge_cycle', labels: { month: '按月', day: '按天', once: '一次性' } }]}
        fields={[
          { name: 'code', label: '编码', required: true, when: 'create' },
          { name: 'name', label: '名称', required: true },
          { name: 'category', label: '类别', required: true, kind: 'select', options: [{ value: 'bed', label: '床位费' }, { value: 'care', label: '护理费' }, { value: 'meal', label: '膳食费' }, { value: 'other', label: '其他' }] },
          { name: 'chargeCycle', label: '周期', required: true, kind: 'select', options: [{ value: 'month', label: '按月' }, { value: 'day', label: '按天' }, { value: 'once', label: '一次性' }] },
        ]}
        actions={[{ label: '删除', perm: 'fee:item:edit', danger: true, run: (row) => apiSend('delete', `/api/fee/items/${String(row.id)}`) }]}
      />
      <h3 style={{ marginTop: 24 }}>价格标准</h3>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { feeItemId: string; price: string; effectiveFrom: Dayjs; careLevelId?: string; roomTypeId?: string }) => {
        await apiSend('post', '/api/fee/standards', { ...values, effectiveFrom: readDate(values.effectiveFrom) })
        message.success('已保存价格标准')
        await client.invalidateQueries({ queryKey: ['fee-standards'] })
      }}>
        <Form.Item name="feeItemId" rules={[{ required: true }]}>
          <Select style={{ width: 160 }} placeholder="收费项目" options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Form.Item name="careLevelId">
          <Select allowClear style={{ width: 140 }} placeholder="护理等级" options={(levels.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Form.Item name="roomTypeId">
          <Select allowClear style={{ width: 140 }} placeholder="房型" options={(roomTypes.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Form.Item name="price" rules={[{ required: true }]}><Input placeholder="价格" /></Form.Item>
        <Form.Item name="effectiveFrom" rules={[{ required: true, message: '请选择生效日期' }]}><DatePicker allowClear /></Form.Item>
        <Button type="primary" htmlType="submit">保存标准</Button>
      </Form>
      <Table rowKey="id" dataSource={standards.data ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '项目', dataIndex: 'feeItemId' }, { title: '价格', dataIndex: 'price' }, { title: '生效', dataIndex: 'effectiveFrom', render: (value) => showCell(value, { kind: 'date' }) }]} />
    </div>
  )
}
