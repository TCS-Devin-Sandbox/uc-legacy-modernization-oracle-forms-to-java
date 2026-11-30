export type EmploymentStatus = 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED'
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN'
export type Gender = 'M' | 'F' | 'O'
export type MaritalStatus = 'SINGLE' | 'MARRIED' | 'DIVORCED' | 'WIDOWED'

export interface Location {
  code: string
  name: string
  state: string
}

export interface JobGrade {
  gradeId: number
  name: string
  minSalary: number
  maxSalary: number
}

export interface Department {
  deptId: number
  code: string
  name: string
  locationCode: string
  active: boolean
}

export interface JobTitle {
  jobId: number
  code: string
  title: string
  gradeId: number
  active: boolean
}

export interface Employee {
  empId: number
  empNumber: string
  firstName: string
  lastName: string
  email: string | null
  phoneWork?: string | null
  phoneMobile?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  stateProvince?: string | null
  postalCode?: string | null
  hireDate: string
  terminationDate?: string | null
  deptId: number
  jobId: number
  managerEmpId: number | null
  locationCode: string | null
  employmentType: EmploymentType | string
  employmentStatus: EmploymentStatus | string
  gender?: Gender | string | null
  dateOfBirth?: string | null
  maritalStatus?: MaritalStatus | string | null
}

export interface EmployeeInput {
  firstName: string
  lastName: string
  email?: string | null
  phoneWork?: string | null
  phoneMobile?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  stateProvince?: string | null
  postalCode?: string | null
  hireDate: string
  deptId: number
  jobId: number
  managerEmpId?: number | null
  locationCode?: string | null
  employmentType: string
  gender?: string | null
  dateOfBirth?: string | null
  maritalStatus?: string | null
  startingSalary?: number | null
}

export interface EmployeeSearchCriteria {
  lastName?: string
  firstName?: string
  deptId?: number
  employmentStatus?: string
  locationCode?: string
}

export interface TransferInput {
  newDeptId: number
  newManagerEmpId?: number | null
  newLocationCode?: string | null
  effectiveDate: string
  reason?: string
}

export interface TerminationInput {
  terminationDate: string
  reason: string
  notes?: string
}

export interface SalaryRecord {
  salaryId: number
  empId: number
  effectiveDate: string
  endDate: string | null
  baseSalary: number
  changeReason: string | null
  changePct?: number | null
}

export interface HistoryEntry {
  histId: number
  empId: number
  changeType: string
  effectiveDate: string
  description: string
  createdBy: string
}

export interface LeaveType {
  leaveTypeId: number
  code: string
  name: string
  accrues: boolean
  accrualRate: number | null
  maxBalance: number | null
  requiresApproval: boolean
  minTenureDays: number
}

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'TAKEN'

export interface LeaveRequest {
  requestId: number
  empId: number
  empName: string
  leaveTypeId: number
  leaveTypeName: string
  startDate: string
  endDate: string
  totalDays: number
  halfDay: boolean
  halfDayPeriod: 'AM' | 'PM' | null
  status: LeaveStatus
  reason: string | null
  approverEmpId: number | null
  createdDate: string
}

export interface LeaveRequestInput {
  leaveTypeId: number
  startDate: string
  endDate: string
  halfDay: boolean
  halfDayPeriod?: 'AM' | 'PM' | null
  reason?: string
}

export interface LeaveBalance {
  leaveTypeId: number
  leaveTypeName: string
  year: number
  openingBalance: number
  accrued: number
  used: number
  adjustment: number
  pending: number
  available: number
}

export type PeriodStatus = 'OPEN' | 'CLOSED'
export type RunStatus = 'PENDING' | 'CALCULATING' | 'CALCULATED' | 'APPROVED' | 'REVERSED' | 'ERROR'

export interface PayPeriod {
  periodId: number
  periodName: string
  periodStartDate: string
  periodEndDate: string
  payDate: string
  status: PeriodStatus
}

export interface PayrollRun {
  runId: number
  periodId: number
  runType: 'REGULAR' | 'SUPPLEMENTAL' | 'BONUS' | 'FINAL'
  runDate: string
  status: RunStatus
  employeeCount: number
  totalGross: number
  totalDeductions: number
  totalNet: number
}

export interface PayrollDetail {
  detailId: number
  runId: number
  empId: number
  empName: string
  gross: number
  federalTax: number
  stateTax: number
  socialSecurity: number
  medicare: number
  net: number
  status: 'CALCULATED' | 'ERROR' | 'REVERSED'
  errorMessage?: string | null
}

export type CycleStatus = 'DRAFT' | 'OPEN' | 'CLOSED'
export type ReviewStatus = 'NOT_STARTED' | 'SELF_REVIEW' | 'MANAGER_REVIEW' | 'COMPLETED' | 'ACKNOWLEDGED'

export interface ReviewCycle {
  cycleId: number
  cycleName: string
  cycleYear: number
  startDate: string
  endDate: string
  status: CycleStatus
}

export interface PerformanceReview {
  reviewId: number
  cycleId: number
  empId: number
  empName: string
  reviewerEmpId: number
  status: ReviewStatus
  overallRating: number | null
  ratingLabel: string | null
  selfAssessment: string | null
  managerAssessment: string | null
}

export type GoalCategory = 'BUSINESS' | 'DEVELOPMENT' | 'LEADERSHIP' | 'INNOVATION' | 'COMPLIANCE'

export interface PerformanceGoal {
  goalId: number
  reviewId: number
  goalTitle: string
  goalCategory: GoalCategory
  weightPct: number
  progressPct: number
  targetDate: string | null
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED'
}

export interface GoalInput {
  goalTitle: string
  goalCategory: GoalCategory
  weightPct: number
  targetDate?: string | null
}

export type Module = 'EMPLOYEE' | 'LEAVE' | 'PAYROLL' | 'PERFORMANCE' | 'REPORTS' | 'ADMIN'
export type Action = 'VIEW' | 'CREATE' | 'EDIT' | 'APPROVE' | 'DELETE'

export interface CurrentUser {
  empId: number
  email: string
  displayName: string
  gradeId: number
  permissions: string[]
}

export interface LoginResponse {
  token: string
  user: CurrentUser
}

export interface Page<T> {
  content: T[]
  totalElements: number
}

export interface Lookups {
  departments: Department[]
  jobTitles: JobTitle[]
  locations: Location[]
  leaveTypes: LeaveType[]
}
