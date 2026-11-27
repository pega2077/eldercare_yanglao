import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Form, Input, Modal, Space, Table, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../api'
import { Perm } from './Perm'

interface Column {
  title: string
  dataIndex: string
}

export function SimpleList(props: {
  title: string
  path: string
  queryKey: string
  perm?: string
  columns: Column[]
  fields: { name: string; label: string; required?: boolean }[]
  createPath?: string
}) {
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const query = useQuery({
    queryKey: [props.queryKey],
    queryFn: () => apiGet<{ list?: unknown[] } | unknown[]>(props.path.includes('?') ? props.path : `${props.path}?page=1&pageSize=50`),
  })
  const rows = Array.isArray(query.data) ? query.data : query.data?.list ?? []
  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{props.title}</h2>
        {props.perm && props.createPath ? (
          <Perm code={props.perm}>
            <Button type="primary" onClick={() => setOpen(true)}>新增</Button>
          </Perm>
        ) : null}
      </Space>
      <Table rowKey="id" loading={query.isLoading} dataSource={rows as Record<string, string>[]} columns={props.columns} pagination={{ pageSize: 20 }} />
      <Modal title={`新增${props.title}`} open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()}>
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values) => {
            try {
              await apiSend('post', props.createPath ?? props.path, values)
              message.success('已保存')
              setOpen(false)
              form.resetFields()
              await client.invalidateQueries({ queryKey: [props.queryKey] })
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存失败')
            }
          }}
        >
          {props.fields.map((field) => (
            <Form.Item key={field.name} name={field.name} label={field.label} rules={field.required ? [{ required: true }] : undefined}>
              <Input />
            </Form.Item>
          ))}
        </Form>
      </Modal>
    </div>
  )
}
