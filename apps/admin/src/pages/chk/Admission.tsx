import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, DatePicker, Form, Select, Space, Table, message } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiGet, apiSend } from '../../api'
import { showCell } from '../../components/display'
import { ElderSelect } from '../../components/Selects'

interface BedCard {
  bedId: string
  roomNo: string
  bedNo: string
  status: string
}

interface BedRow {
  id: string
  version: number
  status: string
}

interface AssessmentRow {
  id: string
  status: string
  elderId: string
  elder?: { name?: string }
}

interface ScaleRow {
  id: string
  name: string
}

interface AdmissionRow {
  id: string
  admissionNo: string
  status: string
  bedId: string
  elderId: string
  elder?: { name?: string }
}

export function Admission() {
  const client = useQueryClient()
  const [params] = useSearchParams()
  const [assessForm] = Form.useForm()
  const [admitForm] = Form.useForm()
  const [busyId, setBusyId] = useState('')
  const admissions = useQuery({
    queryKey: ['admissions'],
    queryFn: () => apiGet<{ list: AdmissionRow[] }>('/api/chk/admissions?page=1&pageSize=50'),
  })
  const board = useQuery({ queryKey: ['board'], queryFn: () => apiGet<BedCard[]>('/api/bed/board') })
  const beds = useQuery({ queryKey: ['beds'], queryFn: () => apiGet<BedRow[]>('/api/bed/beds') })
  const scales = useQuery({ queryKey: ['scales'], queryFn: () => apiGet<ScaleRow[]>('/api/chk/scales') })
  const assessments = useQuery({ queryKey: ['assessments'], queryFn: () => apiGet<AssessmentRow[]>('/api/chk/assessments') })
  const versions = new Map((beds.data ?? []).map((bed) => [bed.id, bed.version]))
  const choices = (board.data ?? []).map((bed) => ({
    ...bed,
    version: versions.get(bed.bedId) ?? 0,
  }))
  const openBeds = choices.filter((bed) => bed.status === 'vacant' || bed.status === 'reserved')
  const vacantBeds = choices.filter((bed) => bed.status === 'vacant')
  const confirmed = (assessments.data ?? []).filter((item) => item.status === 'confirmed')

  async function refresh() {
    await client.invalidateQueries({ queryKey: ['admissions'] })
    await client.invalidateQueries({ queryKey: ['board'] })
    await client.invalidateQueries({ queryKey: ['beds'] })
    await client.invalidateQueries({ queryKey: ['assessments'] })
  }

  return (
    <div>
      <h2>入院出院</h2>
      <Form
        form={assessForm}
        layout="inline"
        style={{ marginBottom: 12 }}
        onFinish={async (values: { elderId: string; scaleId: string }) => {
          try {
            const created = await apiSend<{ id: string }>('post', '/api/chk/assessments', values)
            await apiSend('post', `/api/chk/assessments/${created.id}/confirm`, {})
            message.success('评估已确认')
            assessForm.resetFields()
            await refresh()
          } catch (error) {
            message.error(error instanceof Error ? error.message : '评估失败')
          }
        }}
      >
        <Form.Item name="elderId" rules={[{ required: true, message: '请选择老人' }]}>
          <ElderSelect />
        </Form.Item>
        <Form.Item name="scaleId" rules={[{ required: true, message: '请选择量表' }]}>
          <Select style={{ width: 160 }} placeholder="量表" options={(scales.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Button htmlType="submit">确认评估</Button>
      </Form>
      <Form
        form={admitForm}
        layout="inline"
        style={{ marginBottom: 16 }}
        initialValues={{ bedId: params.get('bedId') ?? undefined }}
        onFinish={async (values: { elderId: string; bedId: string; assessmentId: string; admitDate: dayjs.Dayjs }) => {
          const bed = choices.find((item) => item.bedId === values.bedId)
          try {
            await apiSend('post', '/api/chk/admissions', {
              elderId: values.elderId,
              bedId: values.bedId,
              version: bed?.version ?? 0,
              assessmentId: values.assessmentId,
              admitDate: values.admitDate.format('YYYY-MM-DD'),
            })
            message.success('入院已办理')
            admitForm.resetFields()
            await refresh()
          } catch (error) {
            message.error(error instanceof Error ? error.message : '办理失败')
          }
        }}
      >
        <Form.Item name="elderId" rules={[{ required: true, message: '请选择老人' }]}>
          <ElderSelect />
        </Form.Item>
        <Form.Item name="bedId" rules={[{ required: true, message: '请选择床位' }]}>
          <Select
            style={{ width: 180 }}
            placeholder="床位"
            options={openBeds.map((bed) => ({ value: bed.bedId, label: `${bed.roomNo}-${bed.bedNo} ${showCell(bed.status, { dict: 'bed_status' })}` }))}
          />
        </Form.Item>
        <Form.Item name="assessmentId" rules={[{ required: true, message: '请选择已确认评估' }]}>
          <Select
            style={{ width: 200 }}
            placeholder="已确认评估"
            options={confirmed.map((item) => ({ value: item.id, label: `${item.elder?.name ?? item.elderId}` }))}
          />
        </Form.Item>
        <Form.Item name="admitDate" rules={[{ required: true, message: '请选择日期' }]}>
          <DatePicker allowClear />
        </Form.Item>
        <Button type="primary" htmlType="submit">入院</Button>
      </Form>
      <Table
        rowKey="id"
        loading={admissions.isLoading}
        dataSource={admissions.data?.list ?? []}
        columns={[
          { title: '入住号', dataIndex: 'admissionNo' },
          { title: '状态', dataIndex: 'status', render: (value) => showCell(value, { dict: 'admission_status' }) },
          { title: '老人', render: (_value, row) => row.elder?.name && row.elder.name !== '' ? row.elder.name : '-' },
          {
            title: '操作',
            render: (_value, row) => (
              <Space>
                <Button
                  size="small"
                  disabled={busyId === row.id || !['in_residence', 'on_leave'].includes(row.status)}
                  onClick={async () => {
                    const target = vacantBeds.find((bed) => bed.bedId !== row.bedId)
                    if (!target) {
                      message.error('没有可换的空闲床')
                      return
                    }
                    setBusyId(row.id)
                    try {
                      await apiSend('post', `/api/chk/admissions/${row.id}/bed-change`, {
                        bedId: target.bedId,
                        version: target.version,
                        reason: '家属要求换床',
                      })
                      message.success('已换床')
                      await refresh()
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '换床失败')
                    } finally {
                      setBusyId('')
                    }
                  }}
                >
                  换床
                </Button>
                <Button
                  size="small"
                  disabled={busyId === row.id || !['in_residence', 'on_leave'].includes(row.status)}
                  onClick={async () => {
                    setBusyId(row.id)
                    try {
                      await apiSend('post', `/api/chk/admissions/${row.id}/discharge`, {
                        dischargeDate: dayjs().format('YYYY-MM-DD'),
                        reason: '家属接回',
                      })
                      message.success('已办理出院')
                      await refresh()
                    } catch (error) {
                      message.error(error instanceof Error ? error.message : '出院失败')
                    } finally {
                      setBusyId('')
                    }
                  }}
                >
                  出院
                </Button>
              </Space>
            ),
          },
        ]}
      />
    </div>
  )
}
