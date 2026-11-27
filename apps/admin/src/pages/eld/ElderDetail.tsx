import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Descriptions, Form, Input, Select, Switch, Table, Tabs, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useParams } from 'react-router-dom'
import { apiGet, apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'
import { Perm } from '../../components/Perm'

interface Contact { id: string; name: string; relation: string | null; phone: string | null; isEmergency: boolean }
interface Named { id: string; name?: string; title?: string; diagnosis?: string; content?: string; drugName?: string }
interface Elder {
  archiveNo: string
  name: string
  idCard: string | null
  phone: string | null
  status: string
  contacts: Contact[]
  medicalRecords: { id: string; diagnosis: string; recordDate: string }[]
  prescriptions: { id: string; items: { drugName: string }[] }[]
  lifeEvents: { id: string; title: string; eventDate: string; eventType: string }[]
  examRecords: { id: string; examDate: string; conclusion: string | null }[]
  dietPlans: Named[]
  taboos: { id: string; content: string }[]
}

export function ElderDetail() {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['elder', id], queryFn: () => apiGet<Elder>(`/api/elders/${id}`) })
  const items = useQuery({ queryKey: ['exam-items'], queryFn: () => apiGet<{ id: string; name: string; status: string }[]>('/api/eld/exam-items') })
  const elder = query.data
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['elder', id] })
  }
  return (
    <div>
      <h2>老人档案</h2>
      <Descriptions bordered column={2}>
        <Descriptions.Item label="档案号">{elder?.archiveNo}</Descriptions.Item>
        <Descriptions.Item label="姓名">{elder?.name}</Descriptions.Item>
        <Descriptions.Item label="证件号">{elder?.idCard}</Descriptions.Item>
        <Descriptions.Item label="电话">{elder?.phone}</Descriptions.Item>
        <Descriptions.Item label="状态">{showCell(elder?.status, { dict: 'elder_status' })}</Descriptions.Item>
      </Descriptions>
      <Perm code="eld:profile:edit">
        <Button style={{ marginTop: 12 }} onClick={async () => {
          const full = await apiGet<{ idCard: string | null; phone: string | null }>(`/api/elders/${id}/sensitive`)
          message.info(`证件 ${full.idCard ?? ''} 电话 ${full.phone ?? ''}`)
        }}>查看全文</Button>
      </Perm>
      <Tabs
        style={{ marginTop: 16 }}
        items={[
          {
            key: 'contacts',
            label: '联系人',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { name: string; relation?: string; phone?: string; isEmergency?: boolean }) => {
                    await apiSend('post', `/api/elders/${id}/contacts`, values)
                    message.success('已保存联系人')
                    await refresh()
                  }}>
                    <Form.Item name="name" rules={[{ required: true }]}><Input placeholder="姓名" /></Form.Item>
                    <Form.Item name="relation"><Input placeholder="关系" /></Form.Item>
                    <Form.Item name="phone"><Input placeholder="电话" /></Form.Item>
                    <Form.Item name="isEmergency" valuePropName="checked"><Switch checkedChildren="紧急" unCheckedChildren="普通" /></Form.Item>
                    <Button htmlType="submit" type="primary">添加</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.contacts ?? []} pagination={false} columns={[{ title: '姓名', dataIndex: 'name' }, { title: '关系', dataIndex: 'relation' }, { title: '电话', dataIndex: 'phone' }]} />
              </>
            ),
          },
          {
            key: 'medical',
            label: '病历药方',
            children: (
              <Perm code="eld:medical:view">
                <Perm code="eld:medical:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { recordDate: Dayjs; diagnosis: string }) => {
                    await apiSend('post', `/api/elders/${id}/medical-records`, { ...values, recordDate: readDate(values.recordDate) })
                    message.success('已保存病历')
                    await refresh()
                  }}>
                    <Form.Item name="recordDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="diagnosis" rules={[{ required: true }]}><Input placeholder="诊断" /></Form.Item>
                    <Button htmlType="submit">添加病历</Button>
                  </Form>
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { drugName: string }) => {
                    await apiSend('post', `/api/elders/${id}/prescriptions`, { rxDate: new Date().toISOString().slice(0, 10), items: [{ drugName: values.drugName }] })
                    message.success('已保存药方')
                    await refresh()
                  }}>
                    <Form.Item name="drugName" rules={[{ required: true }]}><Input placeholder="药品名称" /></Form.Item>
                    <Button htmlType="submit">添加药方</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.medicalRecords ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'recordDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '诊断', dataIndex: 'diagnosis' }]} />
              </Perm>
            ),
          },
          {
            key: 'events',
            label: '老人事件',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { eventDate: Dayjs; eventType: string; title: string }) => {
                    await apiSend('post', `/api/elders/${id}/life-events`, { ...values, eventDate: readDate(values.eventDate) })
                    message.success('已记录')
                    await refresh()
                  }}>
                    <Form.Item name="eventDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="eventType" rules={[{ required: true }]}><Input placeholder="类型" /></Form.Item>
                    <Form.Item name="title" rules={[{ required: true }]}><Input placeholder="标题" /></Form.Item>
                    <Button htmlType="submit">添加</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.lifeEvents ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'eventDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '类型', dataIndex: 'eventType' }, { title: '标题', dataIndex: 'title' }]} />
              </>
            ),
          },
          {
            key: 'exam',
            label: '体检',
            children: (
              <>
                <Perm code="eld:exam:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { examDate: Dayjs; examItemId: string; resultValue?: string }) => {
                    await apiSend('post', `/api/elders/${id}/exams`, { examDate: readDate(values.examDate), results: [{ examItemId: values.examItemId, resultValue: values.resultValue }] })
                    message.success('已保存体检')
                    await refresh()
                  }}>
                    <Form.Item name="examDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="examItemId" rules={[{ required: true }]}>
                      <Select style={{ width: 160 }} placeholder="项目" options={(items.data ?? []).filter((item) => item.status === 'enabled').map((item) => ({ value: item.id, label: item.name }))} />
                    </Form.Item>
                    <Form.Item name="resultValue"><Input placeholder="结果" /></Form.Item>
                    <Button htmlType="submit">添加</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.examRecords ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'examDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '结论', dataIndex: 'conclusion', render: (value) => value == null || value === '' ? '-' : String(value) }]} />
              </>
            ),
          },
          {
            key: 'diet',
            label: '膳食',
            children: (
              <>
                <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { content: string }) => {
                  await apiSend('post', '/api/diet/taboos', { elderId: id, content: values.content })
                  message.success('已记录忌口')
                  await refresh()
                }}>
                  <Form.Item name="content" rules={[{ required: true }]}><Input placeholder="忌口内容" /></Form.Item>
                  <Button htmlType="submit">添加忌口</Button>
                </Form>
                <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { dietType: string; startDate: Dayjs }) => {
                  await apiSend('post', '/api/diet/plans', { elderId: id, dietType: values.dietType, startDate: readDate(values.startDate) })
                  message.success('已保存饮食计划')
                  await refresh()
                }}>
                  <Form.Item name="dietType" rules={[{ required: true }]}><Input placeholder="饮食类型" /></Form.Item>
                  <Form.Item name="startDate" rules={[{ required: true, message: '请选择开始日期' }]}><DatePicker allowClear /></Form.Item>
                  <Button htmlType="submit">添加计划</Button>
                </Form>
                <Table rowKey="id" dataSource={elder?.taboos ?? []} pagination={false} columns={[{ title: '忌口', dataIndex: 'content' }]} />
              </>
            ),
          },
        ]}
      />
    </div>
  )
}
