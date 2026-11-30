import { ApiError, type HrmsApi } from './HrmsApi'
import type { EmployeeSearchCriteria } from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'
const TOKEN_KEY = 'hrms.token'

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    let message = res.statusText
    try {
      const err = (await res.json()) as { message?: string }
      if (err.message) message = err.message
    } catch {
      // non-JSON error body
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

function query(params: object): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== null) q.set(k, String(v))
  const s = q.toString()
  return s ? `?${s}` : ''
}

/** Talks to the Spring Boot backend. Endpoints follow docs/api-design.md. */
export const httpApi: HrmsApi = {
  async login(username, password) {
    const res = await request<Awaited<ReturnType<HrmsApi['login']>>>('POST', '/auth/login', { username, password })
    sessionStorage.setItem(TOKEN_KEY, res.token)
    return res
  },
  async logout() {
    try {
      await request<void>('POST', '/auth/logout')
    } finally {
      sessionStorage.removeItem(TOKEN_KEY)
    }
  },
  me: () => request('GET', '/auth/me'),
  lookups: () => request('GET', '/lookups'),

  searchEmployees: (c: EmployeeSearchCriteria) => request('GET', `/employees${query(c)}`),
  getEmployee: (id) => request('GET', `/employees/${id}`),
  createEmployee: (input) => request('POST', '/employees', input),
  updateEmployee: (id, input) => request('PUT', `/employees/${id}`, input),
  transferEmployee: (id, input) => request('POST', `/employees/${id}/transfer`, input),
  terminateEmployee: (id, input) => request('POST', `/employees/${id}/terminate`, input),
  getSalaryHistory: (id) => request('GET', `/employees/${id}/salary-history`),
  getEmploymentHistory: (id) => request('GET', `/employees/${id}/history`),

  getMyLeaveRequests: () => request('GET', '/leave/requests'),
  submitLeaveRequest: (input) => request('POST', '/leave/requests', input),
  cancelLeaveRequest: (id) => request('POST', `/leave/requests/${id}/cancel`, {}),
  approveLeaveRequest: (id) => request('POST', `/leave/requests/${id}/approve`, {}),
  rejectLeaveRequest: (id, reason) => request('POST', `/leave/requests/${id}/reject`, { reason }),
  getLeaveBalances: () => request('GET', '/leave/balances'),
  getPendingApprovals: () => request('GET', '/leave/pending-approvals'),
  getTeamCalendar: (month) => request('GET', `/leave/team-calendar${query({ month })}`),
  previewLeaveDays: async (startDate, endDate, halfDay) =>
    (await request<{ days: number }>('GET', `/leave/business-days${query({ startDate, endDate, halfDay })}`)).days,

  getPayPeriods: () => request('GET', '/payroll/periods'),
  getPayrollRuns: (periodId) => request('GET', `/payroll/runs${query({ periodId })}`),
  createPayrollRun: (periodId) => request('POST', '/payroll/runs', { periodId, runType: 'REGULAR' }),
  calculatePayrollRun: (runId) => request('POST', `/payroll/runs/${runId}/calculate`, {}),
  approvePayrollRun: (runId) => request('POST', `/payroll/runs/${runId}/approve`, {}),
  reversePayrollRun: (runId, reason) => request('POST', `/payroll/runs/${runId}/reverse`, { reason }),
  getPayrollDetails: (runId) => request('GET', `/payroll/runs/${runId}/details`),

  getReviewCycles: () => request('GET', '/performance/cycles'),
  getMyReviews: () => request('GET', '/performance/reviews'),
  getReviewsToComplete: () => request('GET', '/performance/reviews/to-complete'),
  submitSelfAssessment: (id, text) => request('POST', `/performance/reviews/${id}/self-assessment`, { text }),
  submitManagerReview: (id, rating, text) =>
    request('POST', `/performance/reviews/${id}/manager-review`, { rating, text }),
  getGoals: (reviewId) => request('GET', `/performance/goals${query({ reviewId })}`),
  addGoal: (reviewId, input) => request('POST', '/performance/goals', { reviewId, ...input }),
  updateGoalProgress: (goalId, progressPct) =>
    request('PUT', `/performance/goals/${goalId}/progress`, { progressPct }),
}
