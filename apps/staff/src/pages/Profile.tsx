import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Card, Descriptions, Typography } from 'antd'
import { useNavigate } from 'react-router-dom'
import { apiGet } from '../api'
import { useAuth } from '../auth'
import { dayText, label, text, when } from '../display'

interface ProfileData {
  account: {
    username: string
    displayName: string
    phone: string | null
    email: string | null
    status: string
    roles: string[]
    lastLoginAt: string | null
  }
  employee: {
    empNo: string
    name: string
    gender: string | null
    phone: string | null
    deptName: string | null
    positionName: string | null
    hireDate: string | null
    qualification: string | null
    status: string
    idCard: string | null
  } | null
}

export function Profile() {
  const auth = useAuth()
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['staff-profile', auth.orgId],
    queryFn: () => apiGet<ProfileData>('/api/staff/profile'),
  })
  const account = query.data?.account
  const employee = query.data?.employee
  return (
    <div>
      <Typography.Title level={4} style={{ marginTop: 0 }}>个人信息</Typography.Title>
      {query.isError ? <Alert type="error" showIcon style={{ marginBottom: 12 }} message={query.error instanceof Error ? query.error.message : '加载失败'} /> : null}
      <Card title="账号" size="small" style={{ marginBottom: 12 }}>
        <Descriptions column={1} size="small">
          <Descriptions.Item label="用户名">{text(account?.username)}</Descriptions.Item>
          <Descriptions.Item label="姓名">{text(account?.displayName)}</Descriptions.Item>
          <Descriptions.Item label="手机">{text(account?.phone)}</Descriptions.Item>
          <Descriptions.Item label="邮箱">{text(account?.email)}</Descriptions.Item>
          <Descriptions.Item label="状态">{label('org_status', account?.status)}</Descriptions.Item>
          <Descriptions.Item label="角色">{account && account.roles.length > 0 ? account.roles.join('、') : '-'}</Descriptions.Item>
          <Descriptions.Item label="最近登录">{when(account?.lastLoginAt)}</Descriptions.Item>
        </Descriptions>
      </Card>
      <Card title="工作人员" size="small" style={{ marginBottom: 12 }}>
        {query.isSuccess && !employee ? <Alert type="warning" showIcon message="当前账号未绑定员工，需要员工身份的登记请联系管理员。" /> : null}
        {employee ? (
          <Descriptions column={1} size="small">
            <Descriptions.Item label="工号">{text(employee.empNo)}</Descriptions.Item>
            <Descriptions.Item label="姓名">{text(employee.name)}</Descriptions.Item>
            <Descriptions.Item label="性别">{label('gender', employee.gender)}</Descriptions.Item>
            <Descriptions.Item label="手机">{text(employee.phone)}</Descriptions.Item>
            <Descriptions.Item label="部门">{text(employee.deptName)}</Descriptions.Item>
            <Descriptions.Item label="岗位">{text(employee.positionName)}</Descriptions.Item>
            <Descriptions.Item label="入职日期">{dayText(employee.hireDate)}</Descriptions.Item>
            <Descriptions.Item label="资质">{text(employee.qualification)}</Descriptions.Item>
            <Descriptions.Item label="状态">{label('employee_status', employee.status)}</Descriptions.Item>
            <Descriptions.Item label="证件号">{text(employee.idCard)}</Descriptions.Item>
          </Descriptions>
        ) : null}
      </Card>
      <Button type="primary" danger block onClick={() => { auth.logout(); navigate('/login') }}>退出登录</Button>
    </div>
  )
}
