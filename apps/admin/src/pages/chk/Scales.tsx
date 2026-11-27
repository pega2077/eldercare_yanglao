import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Table, message } from 'antd'
import { apiGet, apiSend } from '../../api'
import { Perm } from '../../components/Perm'

interface Scale { id: string; code: string; name: string; items: { title: string }[] }

export function Scales() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['scales'], queryFn: () => apiGet<Scale[]>('/api/chk/scales') })
  return (
    <div>
      <h2>准入评估</h2>
      <Perm code="chk:assess:edit">
        <Form layout="inline" style={{ marginBottom: 16 }} onFinish={async (values: { code: string; name: string; title: string }) => {
          await apiSend('post', '/api/chk/scales', { code: values.code, name: values.name, items: [{ itemNo: '1', title: values.title }] })
          message.success('已保存量表')
          await client.invalidateQueries({ queryKey: ['scales'] })
        }}>
          <Form.Item name="code" rules={[{ required: true }]}><Input placeholder="编码" /></Form.Item>
          <Form.Item name="name" rules={[{ required: true }]}><Input placeholder="名称" /></Form.Item>
          <Form.Item name="title" rules={[{ required: true }]}><Input placeholder="第一题" /></Form.Item>
          <Button type="primary" htmlType="submit">新增</Button>
        </Form>
      </Perm>
      <Table
        rowKey="id"
        dataSource={query.data ?? []}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '编码', dataIndex: 'code' },
          { title: '名称', dataIndex: 'name' },
          { title: '题目', render: (_value, row) => row.items.map((item) => item.title).join('、') },
        ]}
      />
    </div>
  )
}
