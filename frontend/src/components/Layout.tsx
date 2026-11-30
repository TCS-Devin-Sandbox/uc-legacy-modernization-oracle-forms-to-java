import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { titleCase } from '../format'
import { API_MODE } from '../api'

export function Layout() {
  const { user, can, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="app">
      <header className="app-header">
        <NavLink to="/" className="brand">HRMS</NavLink>
        <nav aria-label="Main menu" className="main-nav">
          <NavLink to="/employees">Employees</NavLink>
          <NavLink to="/leave">Leave</NavLink>
          {can('PAYROLL', 'VIEW') && <NavLink to="/payroll">Payroll</NavLink>}
          <NavLink to="/performance">Performance</NavLink>
        </nav>
        <div className="user-box">
          {API_MODE === 'mock' && <span className="badge badge-draft" title="Using the in-browser mock API">Mock API</span>}
          <span>{titleCase(user?.displayName)}</span>
          <button
            type="button"
            className="link-button"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}
