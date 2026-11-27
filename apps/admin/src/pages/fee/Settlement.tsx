import { Button, DatePicker, Form, Input, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useState } from 'react'
import { apiSend } from '../../api'
import { readDate, showCell } from '../../components/display'

interface SettlementRow { status: string; balanceDue: string; totalDue: string; totalPaid: string }

export function Settlement() {
  const [result, setResult] = useState<SettlementRow | null>(null)
  return (
    <div>
      <h2>出院结算</h2>
      <Form layout="inline" onFinish={async (values: { admissionId: string; settleDate: Dayjs }) => {
        const row = await apiSend<SettlementRow>('post', '/api/fee/settlements', { admissionId: values.admissionId, settleDate: readDate(values.settleDate) })
        setResult(row)
        message.success(row.status === 'settled' ? '已结清' : `尚欠 ${row.balanceDue}`)
      }}>
        <Form.Item name="admissionId" rules={[{ required: true, message: '请填写入住编号' }]}><Input placeholder="入住编号" /></Form.Item>
        <Form.Item name="settleDate" rules={[{ required: true, message: '请选择结算日期' }]}><DatePicker allowClear /></Form.Item>
        <Button type="primary" htmlType="submit">结算</Button>
      </Form>
      {result ? <p>应收 {result.totalDue}，已收 {result.totalPaid}，欠款 {result.balanceDue}，状态 {showCell(result.status, { labels: { settled: '已结清', open: '未结清' } })}</p> : null}
    </div>
  )
}
