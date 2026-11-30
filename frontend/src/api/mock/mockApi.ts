// In-memory stand-in for the Spring Boot API so the UI runs before the backend exists.
// It applies the legacy rules from migration-plan/business-rules-catalog.md, with the
// FIX dispositions applied. The backend stays authoritative; delete this once it is live.
import { ApiError, type HrmsApi } from '../HrmsApi'
import type {
  CurrentUser, Employee, HistoryEntry, LeaveBalance, LeaveRequest, PayPeriod, PayrollDetail, PayrollRun,
  PerformanceGoal, PerformanceReview, ReviewCycle, SalaryRecord,
} from '../types'
import {
  HIRE_DATE_MAX_FUTURE_DAYS, LEAVE_MAX_PAST_DAYS, addDays, availableBalance, businessDays, federalTax,
  formatEmpNumber, hasPermission, isValidEmail, isValidRating, medicare, parseIsoDate, permissionsForGrade,
  rangesOverlap, ratingLabel, round2, socialSecurity, stateTax, toIsoDate, todayIso,
} from '../../domain/rules'
import type { Action, Module } from '../types'
import * as seed from './seed'

export const DEMO_PASSWORD = 'Welcome1'
const SESSION_KEY = 'hrms.mock.empId'

export interface MockOptions {
  today?: string
  latencyMs?: number
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

function lastDayOfMonth(year: number, month0: number): string {
  return toIsoDate(new Date(year, month0 + 1, 0))
}

// BR-PAY-003: pay date moves back to Friday when it falls on a weekend.
function payDateFor(endIso: string): string {
  const dow = parseIsoDate(endIso).getDay()
  if (dow === 6) return addDays(endIso, -1)
  if (dow === 0) return addDays(endIso, -2)
  return endIso
}

export function createMockApi(options: MockOptions = {}): HrmsApi {
  const today = options.today ?? todayIso()
  const latency = options.latencyMs ?? 150
  const storage = options.storage === undefined ? globalThis.sessionStorage ?? null : options.storage
  const year = parseIsoDate(today).getFullYear()
  const month0 = parseIsoDate(today).getMonth()

  const employees: Employee[] = seed.employees.map((e) => ({ ...e }))
  const salaries: SalaryRecord[] = seed.salaryRecords.map((s) => ({ ...s }))
  const history: HistoryEntry[] = employees.map((e, i) => ({
    histId: i + 1, empId: e.empId, changeType: 'HIRE', effectiveDate: e.hireDate,
    description: 'Hired', createdBy: 'SYSTEM',
  }))
  const holidays = [`${year}-01-01`, `${year}-07-04`, `${year}-12-25`, `${year + 1}-01-01`]

  const balances: (LeaveBalance & { empId: number })[] = []
  for (const e of employees) {
    for (const t of seed.leaveTypes.filter((lt) => lt.accrues)) {
      const accrued = round2((t.accrualRate ?? 0) * (month0 + 1))
      const b = { empId: e.empId, leaveTypeId: t.leaveTypeId, leaveTypeName: t.name, year,
        openingBalance: t.code === 'PTO' ? 5 : 0, accrued, used: 0, adjustment: 0, pending: 0, available: 0 }
      balances.push(b)
    }
  }

  const leaveRequests: LeaveRequest[] = []
  const periods: PayPeriod[] = [-1, 0, 1].map((offset, i) => {
    const d = new Date(year, month0 + offset, 1)
    const end = lastDayOfMonth(d.getFullYear(), d.getMonth())
    return {
      periodId: i + 1,
      periodName: d.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      periodStartDate: toIsoDate(d), periodEndDate: end, payDate: payDateFor(end),
      status: offset < 0 ? 'CLOSED' : 'OPEN',
    }
  })
  const runs: PayrollRun[] = []
  const details: PayrollDetail[] = []

  const cycles: ReviewCycle[] = [
    { cycleId: 1, cycleName: `${year} Annual Review`, cycleYear: year, startDate: `${year}-01-01`, endDate: `${year}-12-31`, status: 'OPEN' },
    { cycleId: 2, cycleName: `${year + 1} Annual Review`, cycleYear: year + 1, startDate: `${year + 1}-01-01`, endDate: `${year + 1}-12-31`, status: 'DRAFT' },
    { cycleId: 3, cycleName: `${year - 1} Annual Review`, cycleYear: year - 1, startDate: `${year - 1}-01-01`, endDate: `${year - 1}-12-31`, status: 'CLOSED' },
  ]
  // BR-PRF-002: one review per active employee that has a manager.
  const reviews: PerformanceReview[] = employees
    .filter((e) => e.employmentStatus === 'ACTIVE' && e.managerEmpId !== null)
    .map((e, i) => ({
      reviewId: i + 1, cycleId: 1, empId: e.empId, empName: name(e), reviewerEmpId: e.managerEmpId as number,
      status: 'NOT_STARTED', overallRating: null, ratingLabel: null, selfAssessment: null, managerAssessment: null,
    }))
  const goals: PerformanceGoal[] = []

  let currentEmpId: number | null = storage ? Number(storage.getItem(SESSION_KEY)) || null : null
  const seq = { emp: 0, hist: history.length, salary: Math.max(...salaries.map((s) => s.salaryId)), leave: 0, run: 0, detail: 0, goal: 0 }

  function name(e: Employee): string {
    return `${e.firstName} ${e.lastName}`
  }
  function respond<T>(value: T): Promise<T> {
    const copy = structuredClone(value)
    return latency > 0 ? new Promise((r) => setTimeout(() => r(copy), latency)) : Promise.resolve(copy)
  }
  function fail(status: number, message: string): never {
    throw new ApiError(status, message)
  }
  function emp(id: number): Employee {
    return employees.find((e) => e.empId === id) ?? fail(404, 'Employee not found.')
  }
  function gradeOf(e: Employee): number {
    return seed.jobTitles.find((j) => j.jobId === e.jobId)?.gradeId ?? 0
  }
  function me(): Employee {
    if (currentEmpId === null) fail(401, 'Session expired. Please log in again.')
    return emp(currentEmpId)
  }
  function require(module: Module, action: Action): Employee {
    const user = me()
    if (!hasPermission(gradeOf(user), module, action)) fail(403, 'Access denied.')
    return user
  }
  function toUser(e: Employee): CurrentUser {
    return { empId: e.empId, email: e.email ?? '', displayName: name(e), gradeId: gradeOf(e), permissions: permissionsForGrade(gradeOf(e)) }
  }
  function addHistory(empId: number, changeType: string, effectiveDate: string, description: string) {
    history.push({ histId: ++seq.hist, empId, changeType, effectiveDate, description, createdBy: me().email ?? 'SYSTEM' })
  }
  function balance(empId: number, leaveTypeId: number, y: number) {
    let b = balances.find((x) => x.empId === empId && x.leaveTypeId === leaveTypeId && x.year === y)
    if (!b) {
      const t = seed.leaveTypes.find((lt) => lt.leaveTypeId === leaveTypeId)!
      b = { empId, leaveTypeId, leaveTypeName: t.name, year: y, openingBalance: 0, accrued: 0, used: 0, adjustment: 0, pending: 0, available: 0 }
      balances.push(b)
    }
    return b
  }
  function leaveDays(start: string, end: string, halfDay: boolean): number {
    if (start > end) fail(400, 'Start date must be on or before end date.')
    if (halfDay) {
      if (start !== end) fail(400, 'A half-day request must start and end on the same day.') // BR-LV-006 FIX
      return businessDays(start, end, holidays) === 0 ? 0 : 0.5
    }
    return businessDays(start, end, holidays)
  }
  function req(id: number): LeaveRequest {
    return leaveRequests.find((r) => r.requestId === id) ?? fail(404, 'Leave request not found.')
  }
  function validateRefs(deptId: number, jobId: number, managerEmpId?: number | null) {
    if (!seed.departments.some((d) => d.deptId === deptId && d.active)) fail(400, 'Invalid department.')
    if (!seed.jobTitles.some((j) => j.jobId === jobId && j.active)) fail(400, 'Invalid job title.')
    if (managerEmpId) {
      const m = employees.find((e) => e.empId === managerEmpId)
      if (!m || m.employmentStatus !== 'ACTIVE') fail(400, 'Manager must be an active employee.')
    }
  }
  function validateEmail(email: string | null | undefined, selfId?: number) {
    if (!email) return
    if (!isValidEmail(email)) fail(400, 'Invalid email format.')
    const dup = employees.some((e) => e.empId !== selfId && e.employmentStatus === 'ACTIVE' && e.email?.toLowerCase() === email.trim().toLowerCase())
    if (dup) fail(409, 'Email address is already used by an active employee.') // BR-EMP-023
  }
  function seedRequest(empId: number, leaveTypeId: number, startDate: string, endDate: string, status: 'PENDING' | 'APPROVED') {
    const e = emp(empId)
    const t = seed.leaveTypes.find((lt) => lt.leaveTypeId === leaveTypeId)!
    const totalDays = businessDays(startDate, endDate, holidays)
    const b = balance(empId, leaveTypeId, parseIsoDate(startDate).getFullYear())
    if (status === 'PENDING') b.pending += totalDays
    else b.used += totalDays
    leaveRequests.push({ requestId: ++seq.leave, empId, empName: name(e), leaveTypeId, leaveTypeName: t.name, startDate, endDate,
      totalDays, halfDay: false, halfDayPeriod: null, status, reason: 'Planned time off', approverEmpId: e.managerEmpId, createdDate: today })
  }
  seedRequest(34, 1, nextWeekday(addDays(today, 14)), addDays(nextWeekday(addDays(today, 14)), 2), 'PENDING')
  seedRequest(35, 1, nextWeekday(addDays(today, 7)), nextWeekday(addDays(today, 7)), 'APPROVED')
  seedRequest(31, 2, nextWeekday(addDays(today, 3)), nextWeekday(addDays(today, 3)), 'PENDING')

  function nextWeekday(iso: string): string {
    let d = iso
    while ([0, 6].includes(parseIsoDate(d).getDay())) d = addDays(d, 1)
    return d
  }

  function withAvailable(b: LeaveBalance): LeaveBalance {
    return { ...b, available: availableBalance(b) }
  }
  function run(id: number): PayrollRun {
    return runs.find((r) => r.runId === id) ?? fail(404, 'Payroll run not found.')
  }
  function review(id: number): PerformanceReview {
    return reviews.find((r) => r.reviewId === id) ?? fail(404, 'Review not found.')
  }

  return {
    async login(username, password) {
      // BR-SEC-001..003; BR-SEC-005 FIX: the password is checked.
      const e = employees
        .filter((x) => x.email?.toLowerCase() === username.trim().toLowerCase() && x.employmentStatus === 'ACTIVE')
        .sort((a, b) => a.empId - b.empId)[0]
      if (!e || password !== DEMO_PASSWORD) fail(401, 'Invalid username or password.')
      currentEmpId = e.empId
      storage?.setItem(SESSION_KEY, String(e.empId))
      return respond({ token: `mock-token-${e.empId}`, user: toUser(e) })
    },
    async logout() {
      currentEmpId = null
      storage?.removeItem(SESSION_KEY)
      return respond(undefined)
    },
    async me() {
      return respond(toUser(me()))
    },
    async lookups() {
      return respond({ departments: seed.departments, jobTitles: seed.jobTitles, locations: seed.locations, leaveTypes: seed.leaveTypes })
    },

    async searchEmployees(c) {
      require('EMPLOYEE', 'VIEW')
      const starts = (v: string, p?: string) => !p || v.toUpperCase().startsWith(p.trim().toUpperCase())
      const result = employees
        .filter((e) => starts(e.lastName, c.lastName) && starts(e.firstName, c.firstName))
        .filter((e) => !c.deptId || e.deptId === c.deptId)
        .filter((e) => !c.employmentStatus || e.employmentStatus === c.employmentStatus)
        .filter((e) => !c.locationCode || e.locationCode === c.locationCode)
        .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)) // BR-EMP-013
      return respond(result)
    },
    async getEmployee(id) {
      require('EMPLOYEE', 'VIEW')
      return respond(emp(id))
    },
    async createEmployee(input) {
      require('EMPLOYEE', 'CREATE')
      if (!input.firstName?.trim() || !input.lastName?.trim()) fail(400, 'First and last name are required.')
      if (input.hireDate > addDays(today, HIRE_DATE_MAX_FUTURE_DAYS)) fail(400, `Hire date cannot be more than ${HIRE_DATE_MAX_FUTURE_DAYS} days in the future.`)
      validateRefs(input.deptId, input.jobId, input.managerEmpId)
      validateEmail(input.email)
      if (input.startingSalary != null && input.startingSalary <= 0) fail(400, 'Salary must be greater than zero.')
      const maxNo = Math.max(0, ...employees.map((e) => Number(e.empNumber.slice(4))))
      const empId = Math.max(...employees.map((e) => e.empId)) + 1 + seq.emp++
      const e: Employee = {
        ...input,
        empId,
        empNumber: formatEmpNumber(maxNo + 1),
        firstName: input.firstName.trim().toUpperCase(), // BR-EMP-007
        lastName: input.lastName.trim().toUpperCase(),
        email: input.email ? input.email.trim().toLowerCase() : null,
        managerEmpId: input.managerEmpId ?? null,
        locationCode: input.locationCode || seed.departments.find((d) => d.deptId === input.deptId)!.locationCode, // BR-EMP-006
        employmentStatus: 'ACTIVE',
        terminationDate: null,
      }
      delete (e as Partial<typeof input>).startingSalary
      employees.push(e)
      if (input.startingSalary) {
        salaries.push({ salaryId: ++seq.salary, empId, effectiveDate: input.hireDate, endDate: null, baseSalary: input.startingSalary, changeReason: 'NEW_HIRE', changePct: null })
      }
      addHistory(empId, 'HIRE', input.hireDate, 'Hired') // BR-EMP-009 / BR-EMP-026 FIX
      return respond(e)
    },
    async updateEmployee(id, input) {
      require('EMPLOYEE', 'EDIT')
      const e = emp(id)
      if (input.deptId || input.jobId || input.managerEmpId) {
        validateRefs(input.deptId ?? e.deptId, input.jobId ?? e.jobId, input.managerEmpId)
      }
      if (input.managerEmpId === id) fail(400, 'An employee cannot report to themselves.')
      validateEmail(input.email, id)
      const patch = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined))
      Object.assign(e, patch)
      if (input.firstName) e.firstName = input.firstName.trim().toUpperCase()
      if (input.lastName) e.lastName = input.lastName.trim().toUpperCase()
      if (input.email) e.email = input.email.trim().toLowerCase()
      return respond(e)
    },
    async transferEmployee(id, input) {
      require('EMPLOYEE', 'EDIT')
      const e = emp(id)
      if (e.employmentStatus !== 'ACTIVE') fail(409, 'Only active employees can be transferred.') // BR-EMP-014
      validateRefs(input.newDeptId, e.jobId, input.newManagerEmpId)
      const from = seed.departments.find((d) => d.deptId === e.deptId)?.name
      const to = seed.departments.find((d) => d.deptId === input.newDeptId)?.name
      e.deptId = input.newDeptId
      if (input.newManagerEmpId) e.managerEmpId = input.newManagerEmpId
      if (input.newLocationCode) e.locationCode = input.newLocationCode
      addHistory(id, 'TRANSFER', input.effectiveDate, `Transferred from ${from} to ${to}${input.reason ? ` (${input.reason})` : ''}`)
      return respond(e)
    },
    async terminateEmployee(id, input) {
      require('EMPLOYEE', 'EDIT')
      const e = emp(id)
      if (e.employmentStatus === 'TERMINATED') fail(409, 'Employee is already terminated.') // BR-EMP-017
      for (const r of leaveRequests.filter((x) => x.empId === id && x.status === 'PENDING')) {
        r.status = 'CANCELLED'
        balance(id, r.leaveTypeId, parseIsoDate(r.startDate).getFullYear()).pending -= r.totalDays // BR-EMP-018 FIX
      }
      for (const s of salaries.filter((x) => x.empId === id && !x.endDate)) s.endDate = input.terminationDate
      e.employmentStatus = 'TERMINATED'
      e.terminationDate = input.terminationDate
      addHistory(id, 'TERMINATION', input.terminationDate, `Terminated: ${input.reason}`)
      return respond(e)
    },
    async getSalaryHistory(id) {
      const user = me()
      if (user.empId !== id && !hasPermission(gradeOf(user), 'PAYROLL', 'VIEW')) fail(403, 'Access denied.')
      return respond(salaries.filter((s) => s.empId === id).sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate)))
    },
    async getEmploymentHistory(id) {
      require('EMPLOYEE', 'VIEW')
      return respond(history.filter((h) => h.empId === id).sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || b.histId - a.histId))
    },

    async getMyLeaveRequests() {
      const user = me()
      return respond(leaveRequests.filter((r) => r.empId === user.empId).sort((a, b) => b.requestId - a.requestId)) // BR-LV-019
    },
    async previewLeaveDays(start, end, halfDay) {
      return respond(leaveDays(start, end, halfDay))
    },
    async submitLeaveRequest(input) {
      const user = require('LEAVE', 'CREATE')
      if (user.employmentStatus !== 'ACTIVE') fail(400, 'Employee is not active.')
      const t = seed.leaveTypes.find((lt) => lt.leaveTypeId === input.leaveTypeId) ?? fail(400, 'Invalid leave type.')
      if (addDays(user.hireDate, t.minTenureDays) > today) fail(400, `${t.name} requires ${t.minTenureDays} days of service.`) // BR-LV-002
      if (input.startDate < addDays(today, -LEAVE_MAX_PAST_DAYS)) fail(400, `Start date cannot be more than ${LEAVE_MAX_PAST_DAYS} days in the past.`) // BR-LV-004
      const totalDays = leaveDays(input.startDate, input.endDate, input.halfDay)
      if (totalDays === 0) fail(400, 'The selected dates contain no working days.') // BR-LV-007
      const overlap = leaveRequests.some((r) => r.empId === user.empId && (r.status === 'PENDING' || r.status === 'APPROVED') &&
        rangesOverlap(r.startDate, r.endDate, input.startDate, input.endDate))
      if (overlap) fail(409, 'The request overlaps an existing pending or approved request.') // BR-LV-008
      // BR-LV-010: balance year = start-date year (legacy mixes SYSDATE year; DECIDE pending).
      const b = balance(user.empId, t.leaveTypeId, parseIsoDate(input.startDate).getFullYear())
      if (t.accrues && availableBalance(b) < totalDays) fail(400, 'Insufficient leave balance.') // BR-LV-009
      const status = t.requiresApproval ? 'PENDING' : 'APPROVED' // BR-LV-011; BR-LV-012 FIX
      if (status === 'PENDING') b.pending += totalDays
      else b.used += totalDays
      const r: LeaveRequest = {
        requestId: ++seq.leave, empId: user.empId, empName: name(user), leaveTypeId: t.leaveTypeId, leaveTypeName: t.name,
        startDate: input.startDate, endDate: input.endDate, totalDays, halfDay: input.halfDay,
        halfDayPeriod: input.halfDay ? input.halfDayPeriod ?? 'AM' : null, status, reason: input.reason || null,
        approverEmpId: user.managerEmpId, createdDate: today,
      }
      leaveRequests.push(r)
      return respond(r)
    },
    async cancelLeaveRequest(id) {
      const user = me()
      const r = req(id)
      if (r.empId !== user.empId) fail(403, 'You can only cancel your own requests.')
      const b = balance(r.empId, r.leaveTypeId, parseIsoDate(r.startDate).getFullYear())
      if (r.status === 'PENDING') b.pending -= r.totalDays
      else if (r.status === 'APPROVED') b.used -= r.totalDays
      else fail(409, 'Only pending or approved requests can be cancelled.') // BR-LV-015
      r.status = 'CANCELLED'
      return respond(r)
    },
    async approveLeaveRequest(id) {
      const user = me()
      const r = req(id)
      if (r.status !== 'PENDING') fail(409, 'Only pending requests can be approved.') // BR-LV-013
      if (r.empId === user.empId || (r.approverEmpId !== user.empId && !hasPermission(gradeOf(user), 'LEAVE', 'APPROVE'))) {
        fail(403, 'You are not the approver for this request.') // BR-LV-013 FIX
      }
      const b = balance(r.empId, r.leaveTypeId, parseIsoDate(r.startDate).getFullYear())
      b.pending -= r.totalDays
      b.used += r.totalDays
      r.status = 'APPROVED'
      return respond(r)
    },
    async rejectLeaveRequest(id) {
      const user = me()
      const r = req(id)
      if (r.status !== 'PENDING') fail(409, 'Only pending requests can be rejected.')
      if (r.empId === user.empId || (r.approverEmpId !== user.empId && !hasPermission(gradeOf(user), 'LEAVE', 'APPROVE'))) {
        fail(403, 'You are not the approver for this request.')
      }
      balance(r.empId, r.leaveTypeId, parseIsoDate(r.startDate).getFullYear()).pending -= r.totalDays // BR-LV-014
      r.status = 'REJECTED'
      return respond(r)
    },
    async getLeaveBalances() {
      const user = me()
      return respond(balances.filter((b) => b.empId === user.empId && b.year === year).map(withAvailable))
    },
    async getPendingApprovals() {
      const user = me()
      return respond(leaveRequests.filter((r) => r.status === 'PENDING' && r.approverEmpId === user.empId))
    },
    async getTeamCalendar(month) {
      const user = me()
      const team = new Set(employees.filter((e) => e.empId === user.empId || e.managerEmpId === user.empId ||
        (user.managerEmpId !== null && e.managerEmpId === user.managerEmpId)).map((e) => e.empId))
      const start = `${month}-01`
      const end = lastDayOfMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1)
      return respond(leaveRequests.filter((r) => team.has(r.empId) && (r.status === 'PENDING' || r.status === 'APPROVED') &&
        rangesOverlap(r.startDate, r.endDate, start, end)).sort((a, b) => a.startDate.localeCompare(b.startDate)))
    },

    async getPayPeriods() {
      require('PAYROLL', 'VIEW')
      return respond([...periods].sort((a, b) => b.periodStartDate.localeCompare(a.periodStartDate))) // BR-PAY-023
    },
    async getPayrollRuns(periodId) {
      require('PAYROLL', 'VIEW')
      return respond(runs.filter((r) => r.periodId === periodId).sort((a, b) => b.runId - a.runId))
    },
    async createPayrollRun(periodId) {
      require('PAYROLL', 'CREATE')
      const p = periods.find((x) => x.periodId === periodId) ?? fail(404, 'Pay period not found.')
      if (p.status === 'CLOSED') fail(409, 'Pay period is closed.') // BR-PAY-004
      const r: PayrollRun = { runId: ++seq.run, periodId, runType: 'REGULAR', runDate: today, status: 'PENDING',
        employeeCount: 0, totalGross: 0, totalDeductions: 0, totalNet: 0 } // BR-PAY-005
      runs.push(r)
      return respond(r)
    },
    async calculatePayrollRun(runId) {
      require('PAYROLL', 'EDIT')
      const r = run(runId)
      if (r.status !== 'PENDING') fail(409, 'Can only calculate runs in PENDING status.') // BR-PAY-006 FIX (enforced in service)
      const p = periods.find((x) => x.periodId === r.periodId)!
      const periodYear = parseIsoDate(p.periodStartDate).getFullYear()
      for (const e of employees.filter((x) => x.employmentStatus === 'ACTIVE')) { // BR-PAY-007
        const sal = salaries.find((s) => s.empId === e.empId && !s.endDate)
        const base = { detailId: ++seq.detail, runId, empId: e.empId, empName: name(e) }
        if (!sal) {
          details.push({ ...base, gross: 0, federalTax: 0, stateTax: 0, socialSecurity: 0, medicare: 0, net: 0, status: 'ERROR', errorMessage: 'No active salary record.' }) // BR-PAY-009
          continue
        }
        const ytd = details.filter((d) => d.empId === e.empId && d.status === 'CALCULATED' &&
          runs.some((x) => x.runId === d.runId && x.status === 'APPROVED' &&
            parseIsoDate(periods.find((pp) => pp.periodId === x.periodId)!.periodStartDate).getFullYear() === periodYear))
          .reduce((s, d) => s + d.gross, 0)
        const gross = round2(sal.baseSalary / 12) // BR-PAY-010
        const state = seed.locations.find((l) => l.code === e.locationCode)?.state
        const fed = federalTax(gross, 'SINGLE') // BR-PAY-011: no W-4 data → SINGLE, 0 allowances
        const st = stateTax(gross, state)
        const ss = socialSecurity(gross, ytd)
        const med = medicare(gross, ytd)
        details.push({ ...base, gross, federalTax: fed, stateTax: st, socialSecurity: ss, medicare: med,
          net: round2(gross - fed - st - ss - med), status: 'CALCULATED' })
      }
      const ok = details.filter((d) => d.runId === runId && d.status === 'CALCULATED')
      r.employeeCount = ok.length
      r.totalGross = round2(ok.reduce((s, d) => s + d.gross, 0))
      r.totalNet = round2(ok.reduce((s, d) => s + d.net, 0))
      r.totalDeductions = round2(r.totalGross - r.totalNet)
      r.status = details.some((d) => d.runId === runId && d.status === 'ERROR') ? 'ERROR' : 'CALCULATED'
      return respond(r)
    },
    async approvePayrollRun(runId) {
      require('PAYROLL', 'APPROVE') // BR-SEC-016
      const r = run(runId)
      if (r.status !== 'CALCULATED') fail(409, 'Only calculated payroll runs can be approved.') // BR-PAY-019
      r.status = 'APPROVED'
      return respond(r)
    },
    async reversePayrollRun(runId, reason) {
      require('PAYROLL', 'APPROVE')
      const r = run(runId)
      if (r.status !== 'CALCULATED' && r.status !== 'APPROVED') fail(409, 'Only calculated or approved runs can be reversed.') // BR-PAY-020 FIX
      if (!reason.trim()) fail(400, 'A reversal reason is required.')
      for (const d of details.filter((x) => x.runId === runId)) d.status = 'REVERSED'
      r.status = 'REVERSED'
      return respond(r)
    },
    async getPayrollDetails(runId) {
      require('PAYROLL', 'VIEW')
      return respond(details.filter((d) => d.runId === runId).sort((a, b) => a.empName.localeCompare(b.empName)))
    },

    async getReviewCycles() {
      me()
      return respond(cycles.filter((c) => c.status === 'OPEN' || c.status === 'DRAFT').sort((a, b) => b.cycleYear - a.cycleYear)) // BR-PRF-007
    },
    async getMyReviews() {
      const user = me()
      return respond(reviews.filter((r) => r.empId === user.empId))
    },
    async getReviewsToComplete() {
      const user = me()
      return respond(reviews.filter((r) => r.reviewerEmpId === user.empId).sort((a, b) => a.empName.localeCompare(b.empName)))
    },
    async submitSelfAssessment(reviewId, text) {
      const user = me()
      const r = review(reviewId)
      if (r.empId !== user.empId) fail(403, 'You can only complete your own self-assessment.')
      if (r.status !== 'NOT_STARTED' && r.status !== 'SELF_REVIEW') fail(409, 'Self-assessment is no longer open for this review.') // BR-PRF-003
      if (!text.trim()) fail(400, 'Self-assessment text is required.')
      r.selfAssessment = text
      r.status = 'MANAGER_REVIEW'
      return respond(r)
    },
    async submitManagerReview(reviewId, rating, text) {
      const user = me()
      const r = review(reviewId)
      if (r.reviewerEmpId !== user.empId) fail(403, 'You are not the reviewer for this employee.')
      if (r.status !== 'MANAGER_REVIEW') fail(409, 'The employee has not submitted a self-assessment yet.')
      if (!isValidRating(rating)) fail(400, 'Rating must be between 1.0 and 5.0.') // BR-PRF-004
      r.overallRating = rating
      r.ratingLabel = ratingLabel(rating)
      r.managerAssessment = text
      r.status = 'COMPLETED'
      return respond(r)
    },
    async getGoals(reviewId) {
      me()
      return respond(goals.filter((g) => g.reviewId === reviewId))
    },
    async addGoal(reviewId, input) {
      const user = me()
      const r = review(reviewId)
      if (r.empId !== user.empId && r.reviewerEmpId !== user.empId) fail(403, 'Access denied.')
      if (!input.goalTitle.trim()) fail(400, 'Goal title is required.')
      if (input.weightPct <= 0 || input.weightPct > 100) fail(400, 'Weight must be between 1 and 100.')
      const used = goals.filter((g) => g.reviewId === reviewId).reduce((s, g) => s + g.weightPct, 0)
      if (used + input.weightPct > 100) fail(400, `Goal weights cannot exceed 100% (currently ${used}%).`)
      const g: PerformanceGoal = { goalId: ++seq.goal, reviewId, goalTitle: input.goalTitle.trim(), goalCategory: input.goalCategory,
        weightPct: input.weightPct, progressPct: 0, targetDate: input.targetDate || null, status: 'NOT_STARTED' }
      goals.push(g)
      return respond(g)
    },
    async updateGoalProgress(goalId, progressPct) {
      me()
      const g = goals.find((x) => x.goalId === goalId) ?? fail(404, 'Goal not found.')
      if (progressPct < 0 || progressPct > 100) fail(400, 'Progress must be between 0 and 100.')
      g.progressPct = progressPct
      g.status = progressPct === 0 ? 'NOT_STARTED' : progressPct === 100 ? 'COMPLETED' : 'IN_PROGRESS'
      return respond(g)
    },
  }
}
