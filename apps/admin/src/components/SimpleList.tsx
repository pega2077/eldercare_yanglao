import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, TimePicker, message } from 'antd'
import dayjs from 'dayjs'
import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { apiGet, apiSend } from '../api'
import { fillForm, normalizeForm, showCell, type CellKind } from './display'
import { DictSelect, ElderSelect, EmployeeSelect } from './Selects'
import { Perm } from './Perm'

export interface ListColumn {
  title: string
  dataIndex: string
  dict?: string
  kind?: CellKind
  labels?: Record<string, string>
}

export interface ListField {
  name: string
  label: string
  required?: boolean
  kind?: 'text' | 'password' | 'textarea' | 'number' | 'select' | 'multi' | 'dict' | 'elder' | 'employee' | 'switch' | CellKind
  options?: { value: string; label: string }[]
  dict?: string
  precision?: number
  when?: 'create' | 'edit'
}

export interface ListAction {
  label: string
  perm?: string
  danger?: boolean
  when?: (row: Record<string, unknown>) => boolean
  run: (row: Record<string, unknown>) => Promise<void>
}

interface PageResult {
  list?: Record<string, unknown>[]
  total?: number
}

function csv(columns: ListColumn[], rows: Record<string, unknown>[]) {
  const header = columns.map((column) => column.title).join(',')
  const body = rows.map((row) => columns.map((column) => {
    const text = showCell(row[column.dataIndex], column)
    return `"${text.replace(/"/g, '""')}"`
  }).join(','))
  return `\uFEFF${[header, ...body].join('\n')}`
}

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function textValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'bigint') return String(value)
  return undefined
}

function pickerValue(value: unknown) {
  return dayjs.isDayjs(value) ? value : undefined
}

function FieldInput({
  field,
  id,
  value,
  checked,
  onChange,
}: {
  field: ListField
  id?: string
  value?: unknown
  checked?: boolean
  onChange?: (next: unknown) => void
}) {
  if (field.kind === 'textarea') return <Input.TextArea id={id} rows={3} value={textValue(value)} onChange={onChange} />
  if (field.kind === 'password') return <Input.Password id={id} value={textValue(value)} onChange={onChange} />
  if (field.kind === 'number') return <InputNumber id={id} style={{ width: '100%' }} precision={field.precision} value={numberValue(value)} onChange={onChange} />
  if (field.kind === 'select' || field.kind === 'multi') {
    const selected = field.kind === 'multi'
      ? (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : undefined)
      : textValue(value)
    return <Select id={id} mode={field.kind === 'multi' ? 'multiple' : undefined} options={field.options} value={selected} onChange={onChange} />
  }
  if (field.kind === 'dict' && field.dict) return <DictSelect id={id} typeCode={field.dict} value={textValue(value)} onChange={onChange} />
  if (field.kind === 'elder') return <ElderSelect id={id} value={textValue(value)} onChange={onChange} />
  if (field.kind === 'employee') return <EmployeeSelect id={id} value={textValue(value)} onChange={onChange} />
  if (field.kind === 'switch') return <Switch id={id} checked={!!checked} onChange={onChange} />
  if (field.kind === 'date') return <DatePicker id={id} allowClear style={{ width: '100%' }} value={pickerValue(value)} onChange={onChange} />
  if (field.kind === 'month') return <DatePicker id={id} picker="month" allowClear style={{ width: '100%' }} value={pickerValue(value)} onChange={onChange} />
  if (field.kind === 'datetime') return <DatePicker id={id} showTime allowClear style={{ width: '100%' }} value={pickerValue(value)} onChange={onChange} />
  if (field.kind === 'time') return <TimePicker id={id} format="HH:mm" allowClear style={{ width: '100%' }} value={pickerValue(value)} onChange={onChange} />
  return <Input id={id} value={textValue(value)} onChange={onChange} />
}

export function SimpleList(props: {
  title: string
  path: string
  queryKey: string
  perm?: string
  viewCode?: string
  module?: string
  columns: ListColumn[]
  fields: ListField[]
  createPath?: string
  editPath?: string
  serverPage?: boolean
  keyword?: boolean
  statusOptions?: { value: string; label: string }[]
  actions?: ListAction[]
  extra?: ReactNode
  prepare?: (values: Record<string, unknown>, editing: boolean) => Record<string, unknown>
  params?: Record<string, string | undefined>
  rowExtra?: (row: Record<string, unknown>) => ReactNode
}) {
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<string>()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  const [exporting, setExporting] = useState(false)
  const [reason, setReason] = useState('')
  const [form] = Form.useForm()
  const pageSize = 20
  const query = useQuery({
    queryKey: [props.queryKey, page, keyword, status, props.params],
    queryFn: () => apiGet<PageResult | Record<string, unknown>[]>(props.path, {
      ...(props.serverPage ? { page, pageSize, keyword: keyword || undefined, status } : {}),
      ...props.params,
    }),
  })
  const loaded = Array.isArray(query.data) ? query.data : query.data?.list ?? []
  const filtered = useMemo(() => {
    if (props.serverPage) return loaded
    return loaded.filter((row) => {
      const text = props.columns.map((column) => String(row[column.dataIndex] ?? '')).join(' ')
      const keywordOk = !keyword || text.includes(keyword)
      const statusOk = !status || String(row.status ?? '') === status
      return keywordOk && statusOk
    })
  }, [loaded, keyword, props.columns, props.serverPage, status])
  const rows = props.serverPage ? loaded : filtered.slice((page - 1) * pageSize, page * pageSize)
  const total = props.serverPage ? query.data && !Array.isArray(query.data) ? query.data.total ?? loaded.length : loaded.length : filtered.length
  const fields = props.fields.filter((field) => !field.when || field.when === (editing ? 'edit' : 'create'))

  async function refresh() {
    await client.invalidateQueries({ queryKey: [props.queryKey] })
  }

  return (
    <div>
      <Space style={{ marginBottom: 12 }} wrap>
        <h2 style={{ margin: 0 }}>{props.title}</h2>
        {props.keyword === false ? null : <Input.Search allowClear placeholder="筛选" onSearch={(value) => { setKeyword(value); setPage(1) }} style={{ width: 200 }} />}
        {props.statusOptions ? (
          <Select allowClear placeholder="状态" style={{ width: 140 }} options={props.statusOptions} value={status} onChange={(value) => { setStatus(value); setPage(1) }} />
        ) : null}
        {props.perm && props.createPath ? (
          <Perm code={props.perm}>
            <Button type="primary" onClick={() => { setEditing(null); form.resetFields(); setOpen(true) }}>新增</Button>
          </Perm>
        ) : null}
        {props.viewCode && props.module ? (
          <Perm code={props.viewCode}>
            <Button onClick={() => setExporting(true)}>导出</Button>
          </Perm>
        ) : null}
        {props.extra}
      </Space>
      <Table
        rowKey="id"
        loading={query.isLoading}
        dataSource={rows}
        pagination={{ current: page, pageSize, total, onChange: setPage }}
        columns={[
          ...props.columns.map((column) => ({
            title: column.title,
            dataIndex: column.dataIndex,
            render: (value: unknown) => showCell(value, column),
          })),
          {
            title: '操作',
            dataIndex: 'id',
            render: (_value, row) => (
              <Space>
                {props.editPath ? (
                  <Button size="small" onClick={() => { setEditing(row); form.setFieldsValue(fillForm(row, props.fields)); setOpen(true) }}>编辑</Button>
                ) : null}
                {props.rowExtra?.(row)}
                {(props.actions ?? []).filter((action) => !action.when || action.when(row)).map((action) => {
                  const button = (
                    <Button key={action.label} size="small" danger={action.danger} onClick={async () => {
                      try {
                        await action.run(row)
                        message.success('已完成')
                        await refresh()
                      } catch (error) {
                        message.error(error instanceof Error ? error.message : '操作失败')
                      }
                    }}>{action.label}</Button>
                  )
                  return action.perm ? <Perm key={action.label} code={action.perm}>{button}</Perm> : button
                })}
              </Space>
            ),
          },
        ]}
      />
      <Modal title={`${editing ? '编辑' : '新增'}${props.title}`} open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()}>
        <Form
          form={form}
          layout="vertical"
          onFinish={async (values: Record<string, unknown>) => {
            const normalized = normalizeForm(values, fields)
            const payload = props.prepare ? props.prepare(normalized, !!editing) : normalized
            try {
              if (editing && props.editPath) {
                await apiSend('patch', `${props.editPath}/${String(editing.id)}`, { ...payload, version: Number(editing.version ?? 0) })
              } else {
                await apiSend('post', props.createPath ?? props.path, payload)
              }
              message.success('已保存')
              setOpen(false)
              form.resetFields()
              await refresh()
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存失败')
            }
          }}
        >
          {fields.map((field) => (
            <Form.Item key={field.name} name={field.name} label={field.label} valuePropName={field.kind === 'switch' ? 'checked' : 'value'} rules={field.required ? [{ required: true, message: `请填写${field.label}` }] : undefined}>
              <FieldInput field={field} />
            </Form.Item>
          ))}
        </Form>
      </Modal>
      <Modal title="导出原因" open={exporting} onCancel={() => setExporting(false)} onOk={async () => {
        try {
          await apiSend('post', '/api/sys/exports', { module: props.module, reason, code: props.viewCode })
          download(`${props.title}.csv`, csv(props.columns, props.serverPage ? loaded : filtered))
          message.success('已导出')
          setExporting(false)
          setReason('')
        } catch (error) {
          message.error(error instanceof Error ? error.message : '导出失败')
        }
      }}>
        <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="请填写原因" />
      </Modal>
    </div>
  )
}

export function ReasonButton(props: { label: string; perm?: string; onSubmit: (reason: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const button = <Button onClick={() => setOpen(true)}>{props.label}</Button>
  return (
    <>
      {props.perm ? <Perm code={props.perm}>{button}</Perm> : button}
      <Modal title={props.label} open={open} onCancel={() => setOpen(false)} onOk={async () => {
        try {
          await props.onSubmit(reason)
          message.success('已完成')
          setOpen(false)
          setReason('')
        } catch (error) {
          message.error(error instanceof Error ? error.message : '操作失败')
        }
      }}>
        <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="请填写原因" />
      </Modal>
    </>
  )
}
