import { Button, Form, Input, message } from 'antd'
import { useState } from 'react'
import { apiSend } from '../../api'

interface SettlementRow { status: string; balanceDue: string; totalDue: string; totalPaid: string }

export function Settlement() {
  const [result, setResult] = useState<SettlementRow | null>(null)
  return (
    <div>
      <h2>出院结算</h2>
      <Form layout="inline" onFinish={async (values: { admissionId: string; settleDate: string }) => {
        const row = await apiSend<SettlementRow>('post', '/api/fee/settlements', values)
        setResult(row)
        message.success(row.status === 'settled' ? '已结清' : `尚欠 ${row.balanceDue}`)
      }}>
        <Form.Item name="admissionId" rules={[{ required: true, message: '请填写入住编号' }]}><Input placeholder="入住编号" /></Form.Item>
        <Form.Item name="settleDate" rules={[{ required: true, message: '请填写结算日期' }]}><Input placeholder="结算日期，如 2026-11-27" /></Form.Item>
        <Button type="primary" htmlType="submit">结算</Button>
      </Form>
      {result ? <p>应收 {result.totalDue}，已收 {result.totalPaid}，欠款 {result.balanceDue}，状态 {result.status}</p> : null}
    </div>
  )
}
