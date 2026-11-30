import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { Providers } from './Providers'
import { api } from './api'

afterEach(() => api.logout())

function renderApp(path = '/') {
  return render(<MemoryRouter initialEntries={[path]}><Providers><App /></Providers></MemoryRouter>)
}

describe('App', () => {
  it('redirects to login and shows the legacy required-field message', async () => {
    renderApp('/employees')
    const button = await screen.findByRole('button', { name: 'Log in' })
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter username and password.')
  })

  it('shows the generic error for a wrong password', async () => {
    renderApp()
    await userEvent.type(await screen.findByLabelText('Username (email)'), 'jessica.nguyen@company.com')
    await userEvent.type(screen.getByLabelText('Password'), 'nope')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid username or password.')
  })

  it('logs in an employee and hides payroll from the menu', async () => {
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: /Employee \(grade 3\)/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('heading', { name: /Welcome, Jessica Nguyen/i })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main menu' })
    expect(nav).toHaveTextContent('Leave')
    expect(nav).not.toHaveTextContent('Payroll')
  })

  it('shows payroll to an admin', async () => {
    renderApp()
    await userEvent.click(await screen.findByRole('button', { name: /HR \/ payroll admin/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await screen.findByRole('heading', { name: /Welcome/ })
    await userEvent.click(screen.getByRole('link', { name: 'Payroll' }))
    expect(await screen.findByRole('heading', { name: 'Payroll' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Create run' })).toBeInTheDocument()
  })
})
