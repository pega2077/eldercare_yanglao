import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Space, Table, message } from 'antd'
import { apiGet, apiSend } from '../../api'

export function Bills() {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['bills'],
    queryFn: () => apiGet<{ list: Record<string, string>[] }>('/api/fee/bills?page=1&pageSize=50'),
  })
  return (
    <div>
      <h2>账单</h2>
      <Form
        layout="inline"
        style={{ marginBottom: 16 }}
        onFinish={async (values: { period: string }) => {
          try {
            await apiSend('post', '/api/fee/bills/generate', values)
            message.success('已生成草稿账单')
            await client.invalidateQueries({ queryKey: ['bills'] })
          } catch (error) {
            message.error(error instanceof Error ? error.message : '出账失败')
          }
        }}
      >
        <Form.Item name="period" rules={[{ required: true, message: '请填写账期' }]}>
          <Input placeholder="账期，如 2026-11" />
        </Form.Item>
        <Button type="primary" htmlType="submit">生成草稿</Button>
      </Form>
      <Space />
      <Table
        rowKey="id"
        loading={query.isLoading}
        dataSource={query.data?.list ?? []}
        columns={[
          { title: '单号', dataIndex: 'billNo' },
          { title: '账期', dataIndex: 'period' },
          { title: '状态', dataIndex: 'status' },
          { title: '应收', dataIndex: 'totalAmount' },
        ]}
      />
    </div>
  )
}
