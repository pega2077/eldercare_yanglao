import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Select, Table, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'
import { ElderSelect } from '../../components/Selects'

interface OrderItem { id: string; drugName: string; status: string }
interface Order { id: string; orderNo: string; status: string; elderName: string | null; items: OrderItem[] }

export function Orders() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['orders'], queryFn: () => apiGet<Order[]>('/api/med/orders') })
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['orders'] })
  }
  return (
    <div>
      <h2>用药单</h2>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { elderId: string; startDate: Dayjs; drugName: string; drugSource: string }) => {
        await apiSend('post', '/api/med/orders', {
          elderId: values.elderId,
          startDate: readDate(values.startDate),
          items: [{ drugSource: values.drugSource, drugName: values.drugName }],
        })
        message.success('已开立用药单')
        await refresh()
      }}>
        <Form.Item name="elderId" rules={[{ required: true }]}><ElderSelect /></Form.Item>
        <Form.Item name="startDate" rules={[{ required: true, message: '请选择开始日期' }]}><DatePicker allowClear /></Form.Item>
        <Form.Item name="drugSource" initialValue="stock" rules={[{ required: true }]}>
          <Select style={{ width: 120 }} options={[{ value: 'stock', label: '药房' }, { value: 'own', label: '自带' }]} />
        </Form.Item>
        <Form.Item name="drugName" rules={[{ required: true }]}><Input placeholder="药品" /></Form.Item>
        <Button type="primary" htmlType="submit">开立</Button>
      </Form>
      <Table
        rowKey="id"
        dataSource={query.data ?? []}
        pagination={{ pageSize: 20 }}
        expandable={{
          expandedRowRender: (order) => (
            <Table
              rowKey="id"
              pagination={false}
              dataSource={order.items}
              columns={[
                { title: '药品', dataIndex: 'drugName' },
                { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'order_status' }) },
                {
                  title: '发药',
                  render: (_value, item) => (
                    <Select
                      style={{ width: 120 }}
                      placeholder="结果"
                      options={[{ value: 'given', label: '已发' }, { value: 'refused', label: '拒用' }, { value: 'missed', label: '遗漏' }]}
                      onChange={async (result) => {
                        const remark = result === 'given' ? undefined : window.prompt('请填写原因')
                        if (result !== 'given' && !remark) return
                        await apiSend('post', '/api/med/dispenses', { orderItemId: item.id, qty: '1', result, remark })
                        message.success('已登记发药')
                        await refresh()
                      }}
                    />
                  ),
                },
              ]}
            />
          ),
        }}
        columns={[
          { title: '单号', dataIndex: 'orderNo' },
          { title: '老人', dataIndex: 'elderName', render: (value: string | null) => value && value !== '' ? value : '-' },
          { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'order_status' }) },
          {
            title: '操作',
            render: (_value, row) => row.status === 'active' ? <Button size="small" onClick={async () => { await apiSend('post', `/api/med/orders/${row.id}/stop`); message.success('已停止'); await refresh() }}>停止</Button> : null,
          },
        ]}
      />
    </div>
  )
}
