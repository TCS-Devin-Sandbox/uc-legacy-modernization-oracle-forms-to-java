// Legacy business rules shared by the UI and the mock API.
// IDs refer to migration-plan/business-rules-catalog.md.
import type { Action, Module } from '../api/types'

export const SESSION_TIMEOUT_MINUTES = 30 // BR-SEC-009 (absolute from login; DECIDE pending)
export const HIRE_DATE_MAX_FUTURE_DAYS = 90 // BR-EMP-022 (form uses 90, DB trigger 180; DECIDE pending)
export const LEAVE_MAX_PAST_DAYS = 5 // BR-LV-004

const ALL_MODULES: Module[] = ['EMPLOYEE', 'LEAVE', 'PAYROLL', 'PERFORMANCE', 'REPORTS', 'ADMIN']
const ALL_ACTIONS: Action[] = ['VIEW', 'CREATE', 'EDIT', 'APPROVE', 'DELETE']

export function permissionKey(module: Module, action: Action): string {
  return `${module}:${action}`
}

// BR-SEC-012: grade >= 8 everything, grade >= 5 VIEW everywhere, everyone LEAVE CREATE/VIEW + EMPLOYEE VIEW.
export function hasPermission(gradeId: number, module: Module, action: Action): boolean {
  if (gradeId >= 8) return true
  if (gradeId >= 5 && action === 'VIEW') return true
  if (module === 'LEAVE' && (action === 'CREATE' || action === 'VIEW')) return true
  if (module === 'EMPLOYEE' && action === 'VIEW') return true
  return false
}

export function permissionsForGrade(gradeId: number): string[] {
  return ALL_MODULES.flatMap((m) =>
    ALL_ACTIONS.filter((a) => hasPermission(gradeId, m, a)).map((a) => permissionKey(m, a)),
  )
}

// BR-SEC-017
export function passwordProblems(password: string): string[] {
  const problems: string[] = []
  if (password.length < 8) problems.push('Password must be at least 8 characters.')
  if (!/[A-Z]/.test(password)) problems.push('Password must contain an uppercase letter.')
  if (!/[0-9]/.test(password)) problems.push('Password must contain a digit.')
  return problems
}

// Single e-mail validator for client and server (fixes BR-EMP-032: sub-domains are accepted).
export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email)
}

// BR-EMP-008: EMP-NNNNNN
export function formatEmpNumber(n: number): string {
  return `EMP-${String(n).padStart(6, '0')}`
}

// BR-SEC-019
export function maskSsn(ssn: string): string {
  const digits = ssn.replace(/\D/g, '')
  return `***-**-${digits.slice(-4)}`
}

// BR-PRF-004
export function ratingLabel(rating: number): string {
  if (rating >= 4.5) return 'Exceptional'
  if (rating >= 3.5) return 'Exceeds Expectations'
  if (rating >= 2.5) return 'Meets Expectations'
  if (rating >= 1.5) return 'Needs Improvement'
  return 'Unsatisfactory'
}

export function isValidRating(rating: number): boolean {
  return rating >= 1 && rating <= 5
}

// --- Dates (ISO yyyy-mm-dd, local calendar) ---

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, days: number): string {
  const d = parseIsoDate(iso)
  d.setDate(d.getDate() + days)
  return toIsoDate(d)
}

export function todayIso(): string {
  return toIsoDate(new Date())
}

// BR-LV-005: Mon–Fri minus holidays; observed holidays not handled (TD-023).
export function businessDays(startIso: string, endIso: string, holidays: string[] = []): number {
  if (startIso > endIso) return 0
  const holidaySet = new Set(holidays)
  let count = 0
  for (let cur = startIso; cur <= endIso; cur = addDays(cur, 1)) {
    const dow = parseIsoDate(cur).getDay()
    if (dow !== 0 && dow !== 6 && !holidaySet.has(cur)) count++
  }
  return count
}

// BR-LV-008: inclusive overlap
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd
}

// BR-LV-009
export function availableBalance(b: {
  openingBalance: number
  accrued: number
  used: number
  adjustment: number
  pending: number
}): number {
  return round2(b.openingBalance + b.accrued - b.used + b.adjustment - b.pending)
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

// --- Payroll (BR-PAY-010, -012, -014, -015). Backend is authoritative; used by the mock API only. ---

export const PERIODS_PER_YEAR: Record<string, number> = { WEEKLY: 52, BIWEEKLY: 26, SEMIMONTHLY: 24, MONTHLY: 12 }

const BRACKETS_SINGLE: [number, number][] = [
  [11600, 0.1], [47150, 0.12], [100525, 0.22], [191950, 0.24], [243725, 0.32], [609350, 0.35], [Infinity, 0.37],
]
const BRACKETS_MARRIED_JOINT: [number, number][] = [
  [23200, 0.1], [94300, 0.12], [201050, 0.22], [383900, 0.24], [487450, 0.32], [731200, 0.35], [Infinity, 0.37],
]

function progressiveTax(taxable: number, brackets: [number, number][]): number {
  let tax = 0
  let lower = 0
  for (const [upper, rate] of brackets) {
    if (taxable <= lower) break
    tax += (Math.min(taxable, upper) - lower) * rate
    lower = upper
  }
  return tax
}

export function federalTax(gross: number, filingStatus: string, allowances = 0, periods = 12): number {
  const annual = gross * periods
  const std = filingStatus === 'MARRIED_JOINT' ? 29200 : 14600
  const taxable = annual - std - allowances * 4300
  if (taxable <= 0) return 0
  // BR-PAY-013: legacy returns 0 for HEAD_OF_HOUSEHOLD; FIX pending a business decision on its brackets.
  if (filingStatus === 'HEAD_OF_HOUSEHOLD') return 0
  const brackets = filingStatus === 'MARRIED_JOINT' ? BRACKETS_MARRIED_JOINT : BRACKETS_SINGLE
  return round2(progressiveTax(taxable, brackets) / periods)
}

export const STATE_TAX_RATES: Record<string, number> = {
  CA: 0.0725, NY: 0.0685, TX: 0, FL: 0, WA: 0, IL: 0.0495, PA: 0.0307, OH: 0.04, NJ: 0.0637, MA: 0.05,
}

export function stateTax(gross: number, state: string | null | undefined): number {
  if (!state) return 0
  return round2(gross * (STATE_TAX_RATES[state] ?? 0.05))
}

export function socialSecurity(gross: number, ytdWagesBefore: number): number {
  const base = 168600
  const taxable = Math.max(0, Math.min(gross, base - ytdWagesBefore))
  return round2(taxable * 0.062)
}

export function medicare(gross: number, ytdWagesBefore: number): number {
  const over = Math.max(0, ytdWagesBefore + gross - Math.max(200000, ytdWagesBefore))
  return round2(gross * 0.0145 + over * 0.009)
}
