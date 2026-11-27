import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tabs, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'

interface Drug { id: string; name: string }
interface Warehouse { id: string; name: string; whType: string; version: number }
interface Stock { id: string; drugId: string; batchNo: string; qty: string; expireDate: string }
interface Alert { drugName?: string; drugId?: string; batchNo?: string; qty?: string; expireDate?: string }

export function Stocks() {
  const client = useQueryClient()
  const drugs = useQuery({ queryKey: ['Drugs'], queryFn: () => apiGet<Drug[]>('/api/med/drugs') })
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => apiGet<Warehouse[]>('/api/med/warehouses') })
  const stocks = useQuery({ queryKey: ['stocks'], queryFn: () => apiGet<Stock[]>('/api/med/stocks') })
  const expiry = useQuery({ queryKey: ['expiry'], queryFn: () => apiGet<Alert[]>('/api/med/alerts/expiry') })
  const quantity = useQuery({ queryKey: ['quantity'], queryFn: () => apiGet<Alert[]>('/api/med/alerts/quantity') })
  const [billId, setBillId] = useState('')
  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [warehouseName, setWarehouseName] = useState('')
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['stocks'] })
    await client.invalidateQueries({ queryKey: ['warehouses'] })
  }
  return (
    <div>
      <h2>药房药库</h2>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { name: string; whType: string }) => {
        await apiSend('post', '/api/med/warehouses', values)
        message.success('已保存仓库')
        await refresh()
      }}>
        <Form.Item name="name" rules={[{ required: true }]}><Input placeholder="仓库名称" /></Form.Item>
        <Form.Item name="whType" rules={[{ required: true }]}>
          <Select style={{ width: 120 }} placeholder="类型" options={[{ value: 'store', label: '药库' }, { value: 'pharmacy', label: '药房' }]} />
        </Form.Item>
        <Button htmlType="submit">新增仓库</Button>
      </Form>
      <Table
        style={{ marginBottom: 16 }}
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={warehouses.data ?? []}
        columns={[
          { title: '仓库', dataIndex: 'name' },
          { title: '类型', dataIndex: 'whType', render: (value) => showCell(value, { dict: 'drug_wh_type' }) },
          {
            title: '操作',
            dataIndex: 'id',
            render: (_value, row) => (
              <Space>
                <Button size="small" onClick={() => { setWarehouse(row); setWarehouseName(row.name) }}>编辑</Button>
                <Button size="small" danger onClick={async () => {
                  try {
                    await apiSend('delete', `/api/med/warehouses/${row.id}`)
                    message.success('已删除')
                    await refresh()
                  } catch (error) {
                    message.error(error instanceof Error ? error.message : '删除失败')
                  }
                }}>删除</Button>
              </Space>
            ),
          },
        ]}
      />
      <Modal title="编辑仓库" open={!!warehouse} onCancel={() => setWarehouse(null)} onOk={async () => {
        if (!warehouse) return
        try {
          await apiSend('patch', `/api/med/warehouses/${warehouse.id}`, { version: warehouse.version, name: warehouseName })
          message.success('已保存')
          setWarehouse(null)
          await refresh()
        } catch (error) {
          message.error(error instanceof Error ? error.message : '保存失败')
        }
      }}>
        <Input value={warehouseName} onChange={(event) => setWarehouseName(event.target.value)} placeholder="仓库名称" />
      </Modal>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { billType: string; toWarehouseId?: string; fromWarehouseId?: string; drugId: string; batchNo: string; expireDate: Dayjs; qty: string }) => {
        const row = await apiSend<{ id: string }>('post', '/api/med/stock-bills', {
          billType: values.billType,
          toWarehouseId: values.toWarehouseId,
          fromWarehouseId: values.fromWarehouseId,
          items: [{ drugId: values.drugId, batchNo: values.batchNo, expireDate: readDate(values.expireDate), qty: values.qty }],
        })
        setBillId(row.id)
        message.success(`单据 ${row.id} 已生成，请确认`)
      }}>
        <Form.Item name="billType" rules={[{ required: true }]}>
          <Select style={{ width: 110 }} placeholder="类型" options={[{ value: 'in', label: '入库' }, { value: 'out', label: '出库' }, { value: 'transfer', label: '调拨' }, { value: 'adjust', label: '调整' }]} />
        </Form.Item>
        <Form.Item name="fromWarehouseId"><Select allowClear style={{ width: 140 }} placeholder="出库仓" options={(warehouses.data ?? []).map((item) => ({ value: item.id, label: item.name }))} /></Form.Item>
        <Form.Item name="toWarehouseId"><Select allowClear style={{ width: 140 }} placeholder="入库仓" options={(warehouses.data ?? []).map((item) => ({ value: item.id, label: item.name }))} /></Form.Item>
        <Form.Item name="drugId" rules={[{ required: true }]}><Select style={{ width: 140 }} placeholder="药品" options={(drugs.data ?? []).map((item) => ({ value: item.id, label: item.name }))} /></Form.Item>
        <Form.Item name="batchNo" rules={[{ required: true }]}><Input placeholder="批次" /></Form.Item>
        <Form.Item name="expireDate" rules={[{ required: true, message: '请选择效期' }]}><DatePicker allowClear /></Form.Item>
        <Form.Item name="qty" rules={[{ required: true }]}><Input placeholder="数量" /></Form.Item>
        <Button type="primary" htmlType="submit">制单</Button>
      </Form>
      <Space style={{ marginBottom: 12 }}>
        <Input placeholder="单据编号" value={billId} onChange={(event) => setBillId(event.target.value)} />
        <Button onClick={async () => {
          await apiSend('post', `/api/med/stock-bills/${billId}/confirm`)
          message.success('库存已确认')
          await refresh()
        }}>确认单据</Button>
      </Space>
      <Tabs items={[
        { key: 'stock', label: '库存', children: <Table rowKey="id" dataSource={stocks.data ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '药品', dataIndex: 'drugId' }, { title: '批次', dataIndex: 'batchNo' }, { title: '效期', dataIndex: 'expireDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '数量', dataIndex: 'qty' }]} /> },
        { key: 'expiry', label: '效期警戒', children: <Table rowKey={(row) => `${row.drugId}-${row.batchNo}`} dataSource={expiry.data ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '药品', dataIndex: 'drugName' }, { title: '批次', dataIndex: 'batchNo' }, { title: '效期', dataIndex: 'expireDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '数量', dataIndex: 'qty' }]} /> },
        { key: 'qty', label: '库存警戒', children: <Table rowKey={(row) => String(row.drugId)} dataSource={quantity.data ?? []} pagination={{ pageSize: 20 }} columns={[{ title: '药品', dataIndex: 'drugName' }, { title: '数量', dataIndex: 'qty' }]} /> },
      ]} />
    </div>
  )
}
