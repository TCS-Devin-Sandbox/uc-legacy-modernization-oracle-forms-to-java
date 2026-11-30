import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { API_MODE } from '../api'
import { DEMO_PASSWORD } from '../api/mock/mockApi'
import { Field } from '../components/ui'
import { errorMessage } from '../format'

// HRMS_LOGIN: BR-SEC-001 both fields required (legacy message kept).
const schema = z.object({
  username: z.string().trim().min(1, 'Please enter username and password.'),
  password: z.string().min(1, 'Please enter username and password.'),
})
type LoginForm = z.infer<typeof schema>

const DEMO_USERS = [
  ['jessica.nguyen@company.com', 'Employee (grade 3)'],
  ['kevin.garcia@company.com', 'Manager (grade 6)'],
  ['rachel.thompson@company.com', 'HR / payroll admin (grade 8)'],
]

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, setValue, formState } = useForm<LoginForm>({ resolver: zodResolver(schema) })

  if (user) return <Navigate to="/" replace />

  const onSubmit = handleSubmit(async ({ username, password }) => {
    setError(null)
    try {
      await login(username, password)
      const from = (location.state as { from?: string } | null)?.from ?? '/'
      navigate(from, { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    }
  })

  const fieldError = formState.errors.username?.message ?? formState.errors.password?.message

  return (
    <div className="login-screen">
      <form className="card login-card" onSubmit={onSubmit} noValidate>
        <h1>HRMS Login</h1>
        <Field label="Username (email)">
          <input autoComplete="username" {...register('username')} />
        </Field>
        <Field label="Password">
          <input type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        {(error || fieldError) && <div role="alert" className="banner error">{error ?? fieldError}</div>}
        <button type="submit" className="primary" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? 'Logging in…' : 'Log in'}
        </button>
        {API_MODE === 'mock' && (
          <div className="demo-users">
            <p className="muted">Mock API demo users (password <code>{DEMO_PASSWORD}</code>):</p>
            {DEMO_USERS.map(([email, role]) => (
              <button
                key={email}
                type="button"
                className="link-button"
                onClick={() => {
                  setValue('username', email)
                  setValue('password', DEMO_PASSWORD)
                }}
              >
                {role}: {email}
              </button>
            ))}
          </div>
        )}
      </form>
    </div>
  )
}
