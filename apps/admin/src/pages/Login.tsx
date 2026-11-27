import { Button, Card, Form, Input, message } from 'antd'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export function Login() {
  const auth = useAuth()
  const navigate = useNavigate()
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f5f5f5' }}>
      <Card title="机构养老运营管理系统" style={{ width: 380 }}>
        <Form
          layout="vertical"
          onFinish={async (values: { username: string; password: string }) => {
            try {
              await auth.login(values.username, values.password)
              navigate('/')
            } catch (error) {
              message.error(error instanceof Error ? error.message : '登录失败')
            }
          }}
        >
          <Form.Item name="username" label="用户名" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}><Input.Password /></Form.Item>
          <Button type="primary" htmlType="submit" block>登录</Button>
        </Form>
      </Card>
    </div>
  )
}
