import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { apiGet, apiSend } from './api'

export interface OrgCard {
  id: string
  code: string
  name: string
  status: string
}

interface Session {
  accessToken: string
  refreshToken: string
  user: { id: string; username: string; displayName: string; defaultOrgId: string | null; employeeId?: string | null }
  orgs: OrgCard[]
  permissions: string[]
  dataScope: string
  employeeId?: string | null
}

interface Me {
  user: { displayName: string; employeeId?: string | null }
  permissions: string[]
  orgs: OrgCard[]
  employeeId?: string | null
}

interface AuthState {
  ready: boolean
  displayName: string
  orgs: OrgCard[]
  permissions: string[]
  orgId: string
  employeeId: string | null
  login: (username: string, password: string) => Promise<void>
  logout: () => void
  switchOrg: (orgId: string) => Promise<void>
  can: (code: string) => boolean
  canAny: (codes: string[]) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/staff') || value.startsWith('//') || value.includes('\\') || value.includes('://')) return '/staff/'
  return value
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [displayName, setDisplayName] = useState(localStorage.getItem('displayName') ?? '')
  const [orgs, setOrgs] = useState<OrgCard[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  const [orgId, setOrgId] = useState(localStorage.getItem('orgId') ?? '')
  const [employeeId, setEmployeeId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('accessToken')
    if (!token) {
      setReady(true)
      return
    }
    apiGet<Me>('/api/auth/me')
      .then((me) => {
        setDisplayName(me.user.displayName)
        setPermissions(me.permissions)
        setOrgs(me.orgs)
        setEmployeeId(me.employeeId ?? me.user.employeeId ?? null)
        setReady(true)
      })
      .catch(() => {
        localStorage.clear()
        setReady(true)
      })
  }, [])

  async function applySession(session: Session, nextOrg?: string) {
    localStorage.setItem('accessToken', session.accessToken)
    localStorage.setItem('refreshToken', session.refreshToken)
    localStorage.setItem('displayName', session.user.displayName)
    const chosen = nextOrg && session.orgs.some((org) => org.id === nextOrg) ? nextOrg : session.user.defaultOrgId ?? session.orgs[0]?.id ?? ''
    if (chosen) localStorage.setItem('orgId', chosen)
    setDisplayName(session.user.displayName)
    setOrgs(session.orgs)
    setOrgId(chosen)
    if (chosen) {
      const me = await apiGet<Me>('/api/auth/me')
      setPermissions(me.permissions)
      setOrgs(me.orgs)
      setEmployeeId(me.employeeId ?? me.user.employeeId ?? null)
    } else {
      setPermissions(session.permissions)
      setEmployeeId(session.employeeId ?? session.user.employeeId ?? null)
    }
  }

  const value = useMemo<AuthState>(() => ({
    ready,
    displayName,
    orgs,
    permissions,
    orgId,
    employeeId,
    can: (code) => permissions.includes(code),
    canAny: (codes) => codes.some((code) => permissions.includes(code)),
    login: async (username, password) => {
      const session = await apiSend<Session>('post', '/api/auth/login', { username, password })
      await applySession(session)
      setReady(true)
    },
    logout: () => {
      localStorage.clear()
      setPermissions([])
      setOrgs([])
      setOrgId('')
      setEmployeeId(null)
      setDisplayName('')
    },
    switchOrg: async (next) => {
      const allowed = orgs.some((org) => org.id === next)
      if (!allowed) throw new Error('无权访问该机构')
      localStorage.setItem('orgId', next)
      setOrgId(next)
      const me = await apiGet<Me>('/api/auth/me')
      setPermissions(me.permissions)
      setEmployeeId(me.employeeId ?? me.user.employeeId ?? null)
    },
  }), [displayName, employeeId, orgId, orgs, permissions, ready])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('AuthProvider 缺失')
  return value
}
