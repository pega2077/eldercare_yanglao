import { Button, Card, Form, Input, message } from 'antd'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { safeNext, useAuth } from '../auth'

export function Login() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const [busy, setBusy] = useState(false)
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f5f5f5', padding: 16 }}>
      <Card title="工作人员工作台" style={{ width: '100%', maxWidth: 380 }}>
        <Form
          layout="vertical"
          onFinish={async (values: { username: string; password: string }) => {
            setBusy(true)
            try {
              await auth.login(values.username, values.password)
              window.location.assign(safeNext(params.get('next')))
            } catch (error) {
              message.error(error instanceof Error ? error.message : '登录失败')
              setBusy(false)
            }
          }}
        >
          <Form.Item name="username" label="用户名" rules={[{ required: true, message: '请输入用户名' }]}><Input /></Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}><Input.Password /></Form.Item>
          <Button type="primary" htmlType="submit" block loading={busy}>登录</Button>
        </Form>
      </Card>
    </div>
  )
}
