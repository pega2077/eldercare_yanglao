import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Space, Table, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { apiGet, apiSend } from '../../api'
import { readMonth, showCell } from '../../components/display'

interface BillItem { id: string; amount: string }
interface Bill {
  id: string
  billNo: string
  period: string
  status: string
  totalAmount: string
  paidAmount: string
  admissionId: string
  items: BillItem[]
}

export function Bills() {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['bills'],
    queryFn: () => apiGet<{ list: Bill[] }>('/api/fee/bills?page=1&pageSize=50'),
  })
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['bills'] })
  }
  return (
    <div>
      <h2>账单</h2>
      <Form layout="inline" style={{ marginBottom: 16 }} onFinish={async (values: { period: Dayjs }) => {
        await apiSend('post', '/api/fee/bills/generate', { period: readMonth(values.period) })
        message.success('已生成草稿账单')
        await refresh()
      }}>
        <Form.Item name="period" rules={[{ required: true, message: '请选择账期' }]}><DatePicker picker="month" allowClear /></Form.Item>
        <Button type="primary" htmlType="submit">生成草稿</Button>
      </Form>
      <Table
        rowKey="id"
        loading={query.isLoading}
        dataSource={query.data?.list ?? []}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '单号', dataIndex: 'billNo' },
          { title: '账期', dataIndex: 'period' },
          { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'bill_status' }) },
          { title: '应收', dataIndex: 'totalAmount' },
          { title: '已收', dataIndex: 'paidAmount' },
          {
            title: '操作',
            render: (_value, row) => (
              <Space wrap>
                {row.status === 'draft' ? <Button size="small" onClick={async () => { await apiSend('post', `/api/fee/bills/${row.id}/issue`); message.success('已出账'); await refresh() }}>出账</Button> : null}
                {row.status !== 'void' ? <Button size="small" onClick={async () => {
                  const reason = window.prompt('作废原因')
                  if (!reason) return
                  await apiSend('post', `/api/fee/bills/${row.id}/void`, { reason })
                  message.success('已作废')
                  await refresh()
                }}>作废</Button> : null}
                {row.items[0] && row.status !== 'void' ? <Button size="small" onClick={async () => {
                  const amount = window.prompt('冲正后金额')
                  const reason = window.prompt('调整原因')
                  if (!amount || !reason) return
                  await apiSend('post', `/api/fee/bills/${row.id}/adjustments`, { itemId: row.items[0].id, amount, reason })
                  message.success('已冲正')
                  await refresh()
                }}>冲正</Button> : null}
                {row.status === 'issued' || row.status === 'partial' ? <Button size="small" onClick={async () => {
                  const amount = window.prompt('收款金额')
                  if (!amount) return
                  await apiSend('post', '/api/fee/payments', { admissionId: row.admissionId, billId: row.id, amount, payMethod: 'cash' })
                  message.success('已收款')
                  await refresh()
                }}>收款</Button> : null}
                <Button size="small" onClick={async () => {
                  await apiSend('post', '/api/fee/notices', { admissionId: row.admissionId, billId: row.id, amount: row.totalAmount, channel: 'sms' })
                  message.success('已发送缴费通知')
                }}>缴费通知</Button>
              </Space>
            ),
          },
        ]}
      />
    </div>
  )
}
