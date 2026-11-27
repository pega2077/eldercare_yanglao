import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Select, Table, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'

interface Dish { id: string; name: string; status: string }
interface Menu { id: string; menuDate: string; mealType: string; status: string }

export function Menus() {
  const client = useQueryClient()
  const dishes = useQuery({ queryKey: ['Dishes'], queryFn: () => apiGet<Dish[]>('/api/diet/dishes') })
  const menus = useQuery({ queryKey: ['menus'], queryFn: () => apiGet<Menu[]>('/api/diet/menus') })
  return (
    <div>
      <h2>配餐表</h2>
      <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { menuDate: Dayjs; mealType: string; dishIds: string[] }) => {
        await apiSend('post', '/api/diet/menus', { ...values, menuDate: readDate(values.menuDate) })
        message.success('已保存菜单')
        await client.invalidateQueries({ queryKey: ['menus'] })
      }}>
        <Form.Item name="menuDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
        <Form.Item name="mealType" rules={[{ required: true }]}>
          <Select style={{ width: 100 }} placeholder="餐别" options={[{ value: 'breakfast', label: '早餐' }, { value: 'lunch', label: '午餐' }, { value: 'dinner', label: '晚餐' }]} />
        </Form.Item>
        <Form.Item name="dishIds" rules={[{ required: true }]}>
          <Select mode="multiple" style={{ width: 280 }} placeholder="菜品" options={(dishes.data ?? []).filter((item) => item.status !== 'disabled').map((item) => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Button type="primary" htmlType="submit">保存</Button>
      </Form>
      <Table
        rowKey="id"
        dataSource={menus.data ?? []}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: '日期', dataIndex: 'menuDate', render: (value) => showCell(value, { kind: 'date' }) },
          { title: '餐别', dataIndex: 'mealType', render: (value) => showCell(value, { dict: 'meal_type' }) },
          { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { labels: { draft: '草稿', published: '已发布' } }) },
          { title: '操作', render: (_value, row) => row.status !== 'published' ? <Button size="small" onClick={async () => { await apiSend('post', `/api/diet/menus/${row.id}/publish`); message.success('已发布'); await client.invalidateQueries({ queryKey: ['menus'] }) }}>发布</Button> : null },
        ]}
      />
    </div>
  )
}
