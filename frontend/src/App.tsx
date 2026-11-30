import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './auth/AuthContext'
import { Layout } from './components/Layout'
import { Loading } from './components/ui'
import { LoginPage } from './pages/LoginPage'
import { MenuPage } from './pages/MenuPage'
import { EmployeePage } from './pages/EmployeePage'
import { LeavePage } from './pages/LeavePage'
import { PayrollPage } from './pages/PayrollPage'
import { PerformancePage } from './pages/PerformancePage'
import type { Action, Module } from './api/types'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

function RequirePermission({ module, action, children }: { module: Module; action: Action; children: ReactNode }) {
  const { can } = useAuth()
  if (!can(module, action)) return <div role="alert" className="banner error">Access denied.</div>
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<MenuPage />} />
        <Route path="employees" element={<EmployeePage />} />
        <Route path="leave" element={<LeavePage />} />
        <Route path="payroll" element={<RequirePermission module="PAYROLL" action="VIEW"><PayrollPage /></RequirePermission>} />
        <Route path="performance" element={<PerformancePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
