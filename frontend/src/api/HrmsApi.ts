import type {
  CurrentUser, Employee, EmployeeInput, EmployeeSearchCriteria, GoalInput, HistoryEntry, LeaveBalance,
  LeaveRequest, LeaveRequestInput, LoginResponse, Lookups, PayPeriod, PayrollDetail, PayrollRun,
  PerformanceGoal, PerformanceReview, ReviewCycle, SalaryRecord, TerminationInput, TransferInput,
} from './types'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Contract between the React UI and the Spring Boot REST API (docs/api-design.md). */
export interface HrmsApi {
  login(username: string, password: string): Promise<LoginResponse>
  logout(): Promise<void>
  me(): Promise<CurrentUser>

  lookups(): Promise<Lookups>

  searchEmployees(criteria: EmployeeSearchCriteria): Promise<Employee[]>
  getEmployee(id: number): Promise<Employee>
  createEmployee(input: EmployeeInput): Promise<Employee>
  updateEmployee(id: number, input: Partial<EmployeeInput>): Promise<Employee>
  transferEmployee(id: number, input: TransferInput): Promise<Employee>
  terminateEmployee(id: number, input: TerminationInput): Promise<Employee>
  getSalaryHistory(id: number): Promise<SalaryRecord[]>
  getEmploymentHistory(id: number): Promise<HistoryEntry[]>

  getMyLeaveRequests(): Promise<LeaveRequest[]>
  submitLeaveRequest(input: LeaveRequestInput): Promise<LeaveRequest>
  cancelLeaveRequest(id: number): Promise<LeaveRequest>
  approveLeaveRequest(id: number): Promise<LeaveRequest>
  rejectLeaveRequest(id: number, reason: string): Promise<LeaveRequest>
  getLeaveBalances(): Promise<LeaveBalance[]>
  getPendingApprovals(): Promise<LeaveRequest[]>
  getTeamCalendar(month: string): Promise<LeaveRequest[]>
  previewLeaveDays(startDate: string, endDate: string, halfDay: boolean): Promise<number>

  getPayPeriods(): Promise<PayPeriod[]>
  getPayrollRuns(periodId: number): Promise<PayrollRun[]>
  createPayrollRun(periodId: number): Promise<PayrollRun>
  calculatePayrollRun(runId: number): Promise<PayrollRun>
  approvePayrollRun(runId: number): Promise<PayrollRun>
  reversePayrollRun(runId: number, reason: string): Promise<PayrollRun>
  getPayrollDetails(runId: number): Promise<PayrollDetail[]>

  getReviewCycles(): Promise<ReviewCycle[]>
  getMyReviews(): Promise<PerformanceReview[]>
  getReviewsToComplete(): Promise<PerformanceReview[]>
  submitSelfAssessment(reviewId: number, text: string): Promise<PerformanceReview>
  submitManagerReview(reviewId: number, rating: number, text: string): Promise<PerformanceReview>
  getGoals(reviewId: number): Promise<PerformanceGoal[]>
  addGoal(reviewId: number, input: GoalInput): Promise<PerformanceGoal>
  updateGoalProgress(goalId: number, progressPct: number): Promise<PerformanceGoal>
}
