import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'
import { Perm } from '../../components/Perm'

interface DictItem { id: string; itemCode: string; itemLabel: string; status: string }
interface DictType { id: string; code: string; name: string; items: DictItem[] }

export function Dicts() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['dict-types'], queryFn: () => apiGet<DictType[]>('/api/sys/dicts/types') })
  const [typeId, setTypeId] = useState<string>()
  const current = (query.data ?? []).find((item) => item.id === typeId) ?? query.data?.[0]
  return (
    <div>
      <h2>字典</h2>
      <Space align="start" style={{ width: '100%' }}>
        <div style={{ width: 360 }}>
          <Perm code="sys:user:edit">
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { code: string; name: string }) => {
              await apiSend('post', '/api/sys/dicts/types', values)
              message.success('已新增类型')
              await client.invalidateQueries({ queryKey: ['dict-types'] })
            }}>
              <Form.Item name="code" rules={[{ required: true }]}><Input placeholder="类型编码" /></Form.Item>
              <Form.Item name="name" rules={[{ required: true }]}><Input placeholder="类型名称" /></Form.Item>
              <Button htmlType="submit" type="primary">新增类型</Button>
            </Form>
          </Perm>
          <Table
            rowKey="id"
            size="small"
            dataSource={query.data ?? []}
            pagination={false}
            onRow={(row) => ({ onClick: () => setTypeId(row.id) })}
            columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }]}
          />
        </div>
        <div style={{ flex: 1 }}>
          <h3>{current ? `${current.name} 的字典项` : '字典项'}</h3>
          <Perm code="sys:user:edit">
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { itemCode: string; itemLabel: string }) => {
              if (!current) return
              await apiSend('post', '/api/sys/dicts/items', { ...values, typeId: current.id })
              message.success('已新增字典项')
              await client.invalidateQueries({ queryKey: ['dict-types'] })
            }}>
              <Form.Item name="itemCode" rules={[{ required: true }]}><Input placeholder="编码" /></Form.Item>
              <Form.Item name="itemLabel" rules={[{ required: true }]}><Input placeholder="名称" /></Form.Item>
              <Button htmlType="submit" type="primary">新增字典项</Button>
            </Form>
          </Perm>
          <Table rowKey="id" dataSource={current?.items ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '编码', dataIndex: 'itemCode' }, { title: '名称', dataIndex: 'itemLabel' }, { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'org_status' }) }]} />
        </div>
      </Space>
    </div>
  )
}
