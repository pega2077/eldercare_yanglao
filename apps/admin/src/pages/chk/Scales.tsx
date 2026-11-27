import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Modal, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { Perm } from '../../components/Perm'

interface ScaleItem { itemNo: string; title: string }
interface Scale { id: string; code: string; name: string; version: number; items: ScaleItem[] }

export function Scales() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['scales'], queryFn: () => apiGet<Scale[]>('/api/chk/scales') })
  const [editing, setEditing] = useState<Scale | null>(null)
  const [name, setName] = useState('')
  const [titles, setTitles] = useState('')
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['scales'] })
  }
  return (
    <div>
      <h2>准入评估</h2>
      <Perm code="chk:assess:edit">
        <Form layout="inline" style={{ marginBottom: 16 }} onFinish={async (values: { code: string; name: string; title: string }) => {
          await apiSend('post', '/api/chk/scales', { code: values.code, name: values.name, items: [{ itemNo: '1', title: values.title }] })
          message.success('已保存量表')
          await refresh()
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
          {
            title: '操作',
            dataIndex: 'id',
            render: (_value, row) => (
              <Perm code="chk:assess:edit">
                <Space>
                  <Button size="small" onClick={() => { setEditing(row); setName(row.name); setTitles(row.items.map((item) => item.title).join('\n')) }}>编辑</Button>
                  <Button size="small" danger onClick={async () => {
                    try {
                      await apiSend('delete', `/api/chk/scales/${row.id}`)
                      message.success('已删除')
                      await refresh()
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '删除失败')
                    }
                  }}>删除</Button>
                </Space>
              </Perm>
            ),
          },
        ]}
      />
      <Modal title="编辑量表" open={!!editing} onCancel={() => setEditing(null)} onOk={async () => {
        if (!editing) return
        const items = titles.split('\n').map((title) => title.trim()).filter(Boolean).map((title, index) => ({ itemNo: String(index + 1), title }))
        if (!name.trim() || items.length === 0) {
          message.error('请填写名称和题目')
          return
        }
        try {
          await apiSend('post', '/api/chk/scales', { id: editing.id, version: editing.version, code: editing.code, name, items })
          message.success('已保存')
          setEditing(null)
          await refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '保存失败')
        }
      }}>
        <Input style={{ marginBottom: 12 }} value={name} onChange={(event) => setName(event.target.value)} placeholder="名称" />
        <Input.TextArea rows={6} value={titles} onChange={(event) => setTitles(event.target.value)} placeholder="每行一道题" />
      </Modal>
    </div>
  )
}
