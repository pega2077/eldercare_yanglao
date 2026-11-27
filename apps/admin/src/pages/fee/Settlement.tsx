import { Button, Form, Input, message } from 'antd'
import { apiSend } from '../../api'

export function Settlement() {
  return (
    <div>
      <h2>出院结算</h2>
      <Form
        layout="inline"
        onFinish={async (values: { admissionId: string; settleDate: string }) => {
          try {
            await apiSend('post', '/api/fee/settlements', values)
            message.success('结算已办理')
          } catch (error) {
            message.error(error instanceof Error ? error.message : '结算失败')
          }
        }}
      >
        <Form.Item name="admissionId" rules={[{ required: true, message: '请填写入住编号' }]}>
          <Input placeholder="入住编号" />
        </Form.Item>
        <Form.Item name="settleDate" rules={[{ required: true, message: '请填写结算日期' }]}>
          <Input placeholder="结算日期，如 2026-11-27" />
        </Form.Item>
        <Button type="primary" htmlType="submit">结算</Button>
      </Form>
    </div>
  )
}
