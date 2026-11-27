import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Modal, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'
import { Perm } from '../../components/Perm'

interface DictItem { id: string; itemCode: string; itemLabel: string; status: string; version: number }
interface DictType { id: string; code: string; name: string; version: number; items: DictItem[] }

export function Dicts() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['dict-types'], queryFn: () => apiGet<DictType[]>('/api/sys/dicts/types') })
  const [typeId, setTypeId] = useState<string>()
  const [typeName, setTypeName] = useState('')
  const [editingType, setEditingType] = useState<DictType | null>(null)
  const [editingItem, setEditingItem] = useState<DictItem | null>(null)
  const [itemLabel, setItemLabel] = useState('')
  const current = (query.data ?? []).find((item) => item.id === typeId) ?? query.data?.[0]
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['dict-types'] })
  }
  return (
    <div>
      <h2>字典</h2>
      <Space align="start" style={{ width: '100%' }}>
        <div style={{ width: 420 }}>
          <Perm code="sys:user:edit">
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { code: string; name: string }) => {
              await apiSend('post', '/api/sys/dicts/types', values)
              message.success('已新增类型')
              await refresh()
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
            columns={[
              { title: '编码', dataIndex: 'code' },
              { title: '名称', dataIndex: 'name' },
              {
                title: '操作',
                dataIndex: 'id',
                render: (_value, row) => (
                  <Perm code="sys:user:edit">
                    <Space>
                      <Button size="small" onClick={(event) => { event.stopPropagation(); setEditingType(row); setTypeName(row.name) }}>编辑</Button>
                      <Button size="small" danger onClick={async (event) => {
                        event.stopPropagation()
                        try {
                          await apiSend('delete', `/api/sys/dicts/types/${row.id}`)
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
        </div>
        <div style={{ flex: 1 }}>
          <h3>{current ? `${current.name} 的字典项` : '字典项'}</h3>
          <Perm code="sys:user:edit">
            <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { itemCode: string; itemLabel: string }) => {
              if (!current) return
              await apiSend('post', '/api/sys/dicts/items', { ...values, typeId: current.id })
              message.success('已新增字典项')
              await refresh()
            }}>
              <Form.Item name="itemCode" rules={[{ required: true }]}><Input placeholder="编码" /></Form.Item>
              <Form.Item name="itemLabel" rules={[{ required: true }]}><Input placeholder="名称" /></Form.Item>
              <Button htmlType="submit" type="primary">新增字典项</Button>
            </Form>
          </Perm>
          <Table
            rowKey="id"
            dataSource={current?.items ?? []}
            pagination={{ pageSize: 20 }}
            columns={[
              { title: '编码', dataIndex: 'itemCode' },
              { title: '名称', dataIndex: 'itemLabel' },
              { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'org_status' }) },
              {
                title: '操作',
                dataIndex: 'id',
                render: (_value, row) => (
                  <Perm code="sys:user:edit">
                    <Space>
                      <Button size="small" onClick={() => { setEditingItem(row); setItemLabel(row.itemLabel) }}>编辑</Button>
                      <Button size="small" danger onClick={async () => {
                        try {
                          await apiSend('delete', `/api/sys/dicts/items/${row.id}`)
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
        </div>
      </Space>
      <Modal title="编辑字典类型" open={!!editingType} onCancel={() => setEditingType(null)} onOk={async () => {
        if (!editingType) return
        try {
          await apiSend('patch', `/api/sys/dicts/types/${editingType.id}`, { version: editingType.version, name: typeName })
          message.success('已保存')
          setEditingType(null)
          await refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '保存失败')
        }
      }}>
        <Input value={typeName} onChange={(event) => setTypeName(event.target.value)} placeholder="类型名称" />
      </Modal>
      <Modal title="编辑字典项" open={!!editingItem} onCancel={() => setEditingItem(null)} onOk={async () => {
        if (!editingItem) return
        try {
          await apiSend('patch', `/api/sys/dicts/items/${editingItem.id}`, { version: editingItem.version, itemLabel })
          message.success('已保存')
          setEditingItem(null)
          await refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '保存失败')
        }
      }}>
        <Input value={itemLabel} onChange={(event) => setItemLabel(event.target.value)} placeholder="名称" />
      </Modal>
    </div>
  )
}
