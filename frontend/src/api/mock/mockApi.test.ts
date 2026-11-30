import { beforeEach, describe, expect, it } from 'vitest'
import { createMockApi, DEMO_PASSWORD } from './mockApi'
import type { HrmsApi } from '../HrmsApi'

const TODAY = '2025-03-12' // Wednesday
let api: HrmsApi

beforeEach(() => {
  api = createMockApi({ today: TODAY, latencyMs: 0, storage: null })
})

describe('login (HRMS_LOGIN / PKG_SECURITY)', () => {
  it('checks the password, unlike the legacy code (BR-SEC-005 fix)', async () => {
    await expect(api.login('jessica.nguyen@company.com', 'wrong')).rejects.toThrow('Invalid username or password.')
  })
  it('matches the email case-insensitively', async () => {
    const res = await api.login('Jessica.Nguyen@Company.com', DEMO_PASSWORD)
    expect(res.user.empId).toBe(34)
  })
  it('rejects terminated employees', async () => {
    await expect(api.login('brian.foster@company.com', DEMO_PASSWORD)).rejects.toThrow('Invalid username or password.')
  })
})

describe('employees (PKG_EMPLOYEE)', () => {
  it('denies create to grade < 8', async () => {
    await api.login('kevin.garcia@company.com', DEMO_PASSWORD)
    await expect(api.createEmployee({ firstName: 'A', lastName: 'B', hireDate: TODAY, deptId: 10, jobId: 10, employmentType: 'FULL_TIME' })).rejects.toThrow('Access denied.')
  })
  it('hires with upper-cased names, next EMP number, salary and history', async () => {
    await api.login('rachel.thompson@company.com', DEMO_PASSWORD)
    const e = await api.createEmployee({ firstName: ' ada ', lastName: 'lovelace', email: 'Ada@Company.com', hireDate: TODAY, deptId: 10, jobId: 10, employmentType: 'FULL_TIME', startingSalary: 90000 })
    expect(e).toMatchObject({ firstName: 'ADA', lastName: 'LOVELACE', email: 'ada@company.com', empNumber: 'EMP-000100', employmentStatus: 'ACTIVE' })
    expect(await api.getSalaryHistory(e.empId)).toHaveLength(1)
    expect((await api.getEmploymentHistory(e.empId))[0].changeType).toBe('HIRE')
  })
  it('rejects a hire date more than 90 days ahead (BR-EMP-022)', async () => {
    await api.login('rachel.thompson@company.com', DEMO_PASSWORD)
    await expect(api.createEmployee({ firstName: 'A', lastName: 'B', hireDate: '2025-07-01', deptId: 10, jobId: 10, employmentType: 'FULL_TIME' })).rejects.toThrow(/90 days/)
  })
  it('cancels pending leave on termination (BR-EMP-018 fix)', async () => {
    await api.login('rachel.thompson@company.com', DEMO_PASSWORD)
    await api.terminateEmployee(34, { terminationDate: TODAY, reason: 'Resigned' })
    await api.login('kevin.garcia@company.com', DEMO_PASSWORD)
    expect(await api.getPendingApprovals()).toHaveLength(0)
  })
})

describe('leave (PKG_LEAVE)', () => {
  beforeEach(async () => {
    await api.login('jessica.nguyen@company.com', DEMO_PASSWORD)
  })
  it('counts business days and reserves the balance as pending', async () => {
    const r = await api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-04-07', endDate: '2025-04-13', halfDay: false })
    expect(r).toMatchObject({ totalDays: 5, status: 'PENDING', approverEmpId: 31 })
    const pto = (await api.getLeaveBalances()).find((b) => b.leaveTypeId === 1)!
    expect(pto.pending).toBeGreaterThanOrEqual(5)
  })
  it('rejects overlapping requests (BR-LV-008)', async () => {
    await api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-04-07', endDate: '2025-04-08', halfDay: false })
    await expect(api.submitLeaveRequest({ leaveTypeId: 2, startDate: '2025-04-08', endDate: '2025-04-08', halfDay: false })).rejects.toThrow(/overlaps/)
  })
  it('auto-approves leave types without approval (BR-LV-012 fix)', async () => {
    const r = await api.submitLeaveRequest({ leaveTypeId: 5, startDate: '2025-04-14', endDate: '2025-04-14', halfDay: false })
    expect(r.status).toBe('APPROVED')
  })
  it('counts a half day as 0.5 and requires one date (BR-LV-006)', async () => {
    expect((await api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-04-15', endDate: '2025-04-15', halfDay: true, halfDayPeriod: 'PM' })).totalDays).toBe(0.5)
    await expect(api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-04-16', endDate: '2025-04-17', halfDay: true })).rejects.toThrow(/same day/)
  })
  it('rejects start dates more than 5 days in the past (BR-LV-004)', async () => {
    await expect(api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-03-03', endDate: '2025-03-03', halfDay: false })).rejects.toThrow(/5 days/)
  })
  it('lets only the manager approve (BR-LV-013 fix)', async () => {
    const r = await api.submitLeaveRequest({ leaveTypeId: 1, startDate: '2025-04-07', endDate: '2025-04-07', halfDay: false })
    await expect(api.approveLeaveRequest(r.requestId)).rejects.toThrow(/not the approver/)
    await api.login('kevin.garcia@company.com', DEMO_PASSWORD)
    expect((await api.approveLeaveRequest(r.requestId)).status).toBe('APPROVED')
  })
})

describe('payroll (PKG_PAYROLL)', () => {
  it('runs create → calculate → approve and refuses to recalculate (BR-PAY-006 fix)', async () => {
    await api.login('rachel.thompson@company.com', DEMO_PASSWORD)
    const open = (await api.getPayPeriods()).find((p) => p.status === 'OPEN')!
    const run = await api.createPayrollRun(open.periodId)
    const calc = await api.calculatePayrollRun(run.runId)
    expect(calc.status).toBe('CALCULATED')
    expect(calc.employeeCount).toBeGreaterThan(20)
    expect(calc.totalNet).toBeLessThan(calc.totalGross)
    await expect(api.calculatePayrollRun(run.runId)).rejects.toThrow(/PENDING/)
    expect((await api.approvePayrollRun(run.runId)).status).toBe('APPROVED')
  })
  it('refuses runs for closed periods (BR-PAY-004)', async () => {
    await api.login('rachel.thompson@company.com', DEMO_PASSWORD)
    const closed = (await api.getPayPeriods()).find((p) => p.status === 'CLOSED')!
    await expect(api.createPayrollRun(closed.periodId)).rejects.toThrow(/closed/)
  })
  it('hides payroll from grade < 5', async () => {
    await api.login('jessica.nguyen@company.com', DEMO_PASSWORD)
    await expect(api.getPayPeriods()).rejects.toThrow('Access denied.')
  })
})

describe('performance (PKG_PERFORMANCE)', () => {
  it('moves a review through self-assessment and manager review', async () => {
    await api.login('jessica.nguyen@company.com', DEMO_PASSWORD)
    const [mine] = await api.getMyReviews()
    await api.submitSelfAssessment(mine.reviewId, 'Delivered the Q3 roadmap.')
    await api.login('kevin.garcia@company.com', DEMO_PASSWORD)
    await expect(api.submitManagerReview(mine.reviewId, 6, 'x')).rejects.toThrow(/between 1.0 and 5.0/)
    const done = await api.submitManagerReview(mine.reviewId, 4, 'Strong year.')
    expect(done).toMatchObject({ status: 'COMPLETED', ratingLabel: 'Exceeds Expectations' })
  })
  it('caps total goal weight at 100%', async () => {
    await api.login('jessica.nguyen@company.com', DEMO_PASSWORD)
    const [mine] = await api.getMyReviews()
    await api.addGoal(mine.reviewId, { goalTitle: 'Ship v2', goalCategory: 'BUSINESS', weightPct: 80 })
    await expect(api.addGoal(mine.reviewId, { goalTitle: 'Learn Rust', goalCategory: 'DEVELOPMENT', weightPct: 30 })).rejects.toThrow(/100%/)
  })
})
