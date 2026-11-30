import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { Action, CurrentUser, Module } from '../api/types'
import { permissionKey } from '../domain/rules'

interface AuthState {
  user: CurrentUser | null
  loading: boolean
  login(username: string, password: string): Promise<void>
  logout(): Promise<void>
  can(module: Module, action: Action): boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.me().then(setUser, () => setUser(null)).finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password)
    setUser(res.user)
  }, [])

  const logout = useCallback(async () => {
    await api.logout()
    queryClient.clear()
    setUser(null)
  }, [queryClient])

  const can = useCallback(
    (module: Module, action: Action) => !!user?.permissions.includes(permissionKey(module, action)),
    [user],
  )

  const value = useMemo(() => ({ user, loading, login, logout, can }), [user, loading, login, logout, can])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
