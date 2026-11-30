import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { titleCase } from '../format'

// HRMS_MENU: one tile per module; Payroll needs PAYROLL:VIEW (BR-SEC-012).
export function MenuPage() {
  const { user, can } = useAuth()
  const tiles = [
    { to: '/employees', title: 'Employees', text: 'Search, hire, update, transfer and terminate employees.', show: true },
    { to: '/leave', title: 'Leave', text: 'Request leave, check balances, approve team requests.', show: true },
    { to: '/payroll', title: 'Payroll', text: 'Create, calculate, approve and reverse payroll runs.', show: can('PAYROLL', 'VIEW') },
    { to: '/performance', title: 'Performance', text: 'Review cycles, self-assessments, manager reviews and goals.', show: true },
  ]
  return (
    <section>
      <h1>Welcome, {titleCase(user?.displayName)}</h1>
      <div className="tiles">
        {tiles.filter((t) => t.show).map((t) => (
          <Link key={t.to} to={t.to} className="card tile">
            <h2>{t.title}</h2>
            <p>{t.text}</p>
          </Link>
        ))}
      </div>
      <p className="muted">Reports and Admin screens are referenced by the legacy menu but their Forms sources are missing, so they are not built yet.</p>
    </section>
  )
}
