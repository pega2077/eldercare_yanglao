import { APP_ROUTES, MENU_GROUPS } from '@yanglao/shared'
import { Button, Layout, Menu, Select, Spin } from 'antd'
import { useMemo } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './auth'
import { Login } from './pages/Login'
import { pages } from './pages'

const { Header, Sider, Content } = Layout
const ElderDetailPage = pages['/eld/elders/:id']

function Shell() {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const visible = APP_ROUTES.filter((route) => auth.can(route.code))
  const items = MENU_GROUPS.map((group) => {
    const children = visible.filter((route) => route.module === group.module).map((route) => ({
      key: route.path,
      label: <Link to={route.path}>{route.title}</Link>,
    }))
    if (children.length === 0) return null
    return { key: group.module, label: group.title, children }
  }).filter((item) => item !== null)

  const routes = useMemo(() => visible, [visible])

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={220} theme="light">
        <div style={{ padding: 16, fontWeight: 600 }}>养老运营</div>
        <Menu mode="inline" selectedKeys={[location.pathname]} items={items} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'flex-end' }}>
          <span>{auth.displayName}</span>
          <a href={import.meta.env.VITE_STAFF_URL || '/staff/'}>移动工作台</a>
          <Select
            style={{ width: 220 }}
            value={auth.orgId || undefined}
            options={auth.orgs.map((org) => ({ value: org.id, label: org.name }))}
            onChange={(value) => {
              auth.switchOrg(value).then(() => window.location.assign('/')).catch((error: Error) => alert(error.message))
            }}
          />
          <Button onClick={() => { auth.logout(); navigate('/login') }}>退出</Button>
        </Header>
        <Content style={{ margin: 16 }}>
          <Routes>
            <Route path="/" element={<Navigate to={routes[0]?.path ?? '/login'} replace />} />
            {APP_ROUTES.map((route) => {
              const Page = pages[route.path]
              if (!Page || !auth.can(route.code)) return null
              return <Route key={route.path} path={route.path} element={<Page />} />
            })}
            <Route path="/eld/elders/:id" element={ElderDetailPage && auth.can('eld:profile:view') ? <ElderDetailPage /> : <Navigate to="/" replace />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  )
}

export function App() {
  const auth = useAuth()
  const token = localStorage.getItem('accessToken')
  if (!auth.ready && token) return <Spin />
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/*" element={token ? <Shell /> : <Navigate to="/login" replace />} />
    </Routes>
  )
}
