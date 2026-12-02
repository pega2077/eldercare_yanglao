import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Modal, Select, Table, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'
import { ElderSelect } from '../../components/Selects'

interface OrderItem { id: string; drugName: string; status: string }
interface DispenseForm { qty: string; planTime: Dayjs; result: string; remark?: string }
interface Order { id: string; orderNo: string; status: string; elderName: string | null; items: OrderItem[] }

export function Orders() {
  const client = useQueryClient()
  const [target, setTarget] = useState<OrderItem | null>(null)
  const query = useQuery({ queryKey: ['orders'], queryFn: () => apiGet<Order[]>('/api/med/orders') })
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['orders'] })
  }
  return (
    <div>
      <h2>用药单</h2>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { elderId: string; startDate: Dayjs; drugName: string; drugSource: string; timePoints?: string }) => {
        await apiSend('post', '/api/med/orders', {
          elderId: values.elderId,
          startDate: readDate(values.startDate),
          items: [{ drugSource: values.drugSource, drugName: values.drugName, timePoints: values.timePoints }],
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
        <Form.Item name="timePoints"><Input placeholder="给药时点 08:00,20:00" /></Form.Item>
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
                  render: (_value, item) => item.status === 'active' ? <Button size="small" onClick={() => setTarget(item)}>发药</Button> : null,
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
      <Modal title={target ? `发药 ${target.drugName}` : '发药'} open={target != null} footer={null} onCancel={() => setTarget(null)} destroyOnClose>
        <Form
          layout="vertical"
          onFinish={async (values: DispenseForm) => {
            if (!target) return
            if (values.result !== 'given' && !values.remark?.trim()) {
              message.error('拒用和遗漏必须填写原因')
              return
            }
            await apiSend('post', '/api/med/dispenses', {
              orderItemId: target.id,
              qty: values.qty,
              result: values.result,
              remark: values.remark,
              planTime: values.planTime.format('YYYY-MM-DD HH:mm'),
            })
            message.success('已登记发药')
            setTarget(null)
            await refresh()
          }}
        >
          <Form.Item name="qty" label="实际数量" rules={[{ required: true, message: '请填写数量' }]}><Input /></Form.Item>
          <Form.Item name="planTime" label="计划时点" rules={[{ required: true, message: '请选择计划时点' }]}><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="result" label="结果" rules={[{ required: true, message: '请选择结果' }]}>
            <Select options={[{ value: 'given', label: '已发' }, { value: 'refused', label: '拒用' }, { value: 'missed', label: '遗漏' }]} />
          </Form.Item>
          <Form.Item name="remark" label="原因"><Input /></Form.Item>
          <Button type="primary" htmlType="submit">提交</Button>
        </Form>
      </Modal>
    </div>
  )
}
