import type { ReactNode } from 'react'
import { useAuth } from '../auth'

export function Perm({ code, children }: { code: string; children: ReactNode }) {
  const auth = useAuth()
  if (!auth.can(code)) return null
  return <>{children}</>
}
