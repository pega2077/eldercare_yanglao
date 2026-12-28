import { STAFF_ENTRIES } from '@yanglao/shared'
import { Button, Layout, Result, Select, Spin } from 'antd'
import type { ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { safeNext, useAuth } from './auth'
import { Beds } from './pages/Beds'
import { Deliveries } from './pages/Deliveries'
import { Elders } from './pages/Elders'
import { Events } from './pages/Events'
import { Handovers } from './pages/Handovers'
import { Leaves } from './pages/Leaves'
import { Login } from './pages/Login'
import { Med } from './pages/Med'
import { Profile } from './pages/Profile'
import { Reception } from './pages/Reception'
import { Schedules } from './pages/Schedules'
import { Tasks } from './pages/Tasks'
import { Workbench } from './pages/Workbench'

const pages: Record<string, () => ReactNode> = {
  '/schedules': Schedules,
  '/tasks': Tasks,
  '/elders': Elders,
  '/handovers': Handovers,
  '/leaves': Leaves,
  '/med': Med,
  '/deliveries': Deliveries,
  '/beds': Beds,
  '/reception': Reception,
  '/events': Events,
}

function historyIndex(): number {
  const state: unknown = window.history.state
  if (state && typeof state === 'object' && 'idx' in state && typeof state.idx === 'number') return state.idx
  return 0
}

function Shell() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const atHome = location.pathname === '/'
  const elderCodes = STAFF_ENTRIES.find((entry) => entry.path === '/elders')?.codes ?? []
  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <Layout.Header style={{ background: '#fff', display: 'flex', gap: 8, alignItems: 'center', padding: '0 12px' }}>
        <Link to="/" style={{ fontWeight: 600, color: 'inherit' }}>工作台</Link>
        <Select
          style={{ flex: 1, minWidth: 0 }}
          value={auth.orgId || undefined}
          options={auth.orgs.map((org) => ({ value: org.id, label: org.name }))}
          onChange={(value) => {
            auth.switchOrg(value).then(() => window.location.assign('/staff/')).catch((error: Error) => alert(error.message))
          }}
        />
        {atHome ? null : (
          <Button onClick={() => { if (historyIndex() > 0) navigate(-1); else navigate('/') }}>返回</Button>
        )}
      </Layout.Header>
      <Layout.Content style={{ padding: 12, maxWidth: 720, width: '100%', margin: '0 auto' }}>
        <Routes>
          <Route path="/" element={<Workbench />} />
          <Route path="/profile" element={<Profile />} />
          {STAFF_ENTRIES.map((entry) => {
            const Page = pages[entry.path]
            if (!Page) return null
            return <Route key={entry.path} path={entry.path} element={auth.canAny(entry.codes) ? <Page /> : <Result status="403" title="无权访问" />} />
          })}
          <Route path="/elders/:id" element={auth.canAny(elderCodes) ? <Elders /> : <Result status="403" title="无权访问" />} />
          <Route path="*" element={<Result status="404" title="页面不存在" />} />
        </Routes>
      </Layout.Content>
    </Layout>
  )
}

export function App() {
  const auth = useAuth()
  const token = localStorage.getItem('accessToken')
  if (!auth.ready && token) return <Spin />
  const next = encodeURIComponent(window.location.pathname + window.location.search)
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/*" element={token ? <Shell /> : <Navigate to={`/login?next=${next}`} replace />} />
    </Routes>
  )
}

export { safeNext }
