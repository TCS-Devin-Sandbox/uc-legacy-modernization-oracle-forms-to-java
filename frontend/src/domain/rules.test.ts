import { describe, expect, it } from 'vitest'
import { businessDays, federalTax, formatEmpNumber, hasPermission, isValidEmail, maskSsn, passwordProblems, ratingLabel } from './rules'

describe('permissions (BR-SEC-012)', () => {
  it('grants everything at grade 8+', () => {
    expect(hasPermission(8, 'PAYROLL', 'APPROVE')).toBe(true)
  })
  it('grants view-only at grade 5-7', () => {
    expect(hasPermission(6, 'PAYROLL', 'VIEW')).toBe(true)
    expect(hasPermission(6, 'PAYROLL', 'CREATE')).toBe(false)
  })
  it('limits grade < 5 to leave create/view and employee view', () => {
    expect(hasPermission(3, 'LEAVE', 'CREATE')).toBe(true)
    expect(hasPermission(3, 'EMPLOYEE', 'VIEW')).toBe(true)
    expect(hasPermission(3, 'EMPLOYEE', 'EDIT')).toBe(false)
    expect(hasPermission(3, 'PAYROLL', 'VIEW')).toBe(false)
  })
})

describe('businessDays (BR-LV-005)', () => {
  it('excludes weekends', () => {
    expect(businessDays('2024-06-03', '2024-06-09')).toBe(5) // Mon..Sun
  })
  it('excludes holidays', () => {
    expect(businessDays('2024-07-01', '2024-07-05', ['2024-07-04'])).toBe(4)
  })
  it('returns 0 for a weekend-only range and reversed ranges', () => {
    expect(businessDays('2024-06-08', '2024-06-09')).toBe(0)
    expect(businessDays('2024-06-10', '2024-06-03')).toBe(0)
  })
})

describe('federalTax (BR-PAY-012, legacy 2024 brackets)', () => {
  it('matches the PL/SQL single bracket for 60k/year', () => {
    // taxable = 60000 - 14600 = 45400 → 1160 + (45400 - 11600) * 0.12 = 5216 / 12
    expect(federalTax(5000, 'SINGLE')).toBeCloseTo(434.67, 2)
  })
  it('returns 0 for HEAD_OF_HOUSEHOLD like the legacy code (BR-PAY-013)', () => {
    expect(federalTax(10000, 'HEAD_OF_HOUSEHOLD')).toBe(0)
  })
})

describe('formatting and validation', () => {
  it('formats employee numbers (BR-EMP-008)', () => expect(formatEmpNumber(42)).toBe('EMP-000042'))
  it('masks SSNs (BR-SEC-019)', () => expect(maskSsn('123-45-6789')).toBe('***-**-6789'))
  it('accepts sub-domain emails (BR-EMP-032 fix)', () => expect(isValidEmail('a.b@mail.company.co.uk')).toBe(true))
  it('rejects malformed emails', () => expect(isValidEmail('a@b')).toBe(false))
  it('labels ratings (BR-PRF-004)', () => {
    expect(ratingLabel(4.5)).toBe('Exceptional')
    expect(ratingLabel(3)).toBe('Meets Expectations')
    expect(ratingLabel(1)).toBe('Unsatisfactory')
  })
  it('checks password complexity (BR-SEC-017)', () => {
    expect(passwordProblems('Welcome1')).toEqual([])
    expect(passwordProblems('short')).toHaveLength(3)
  })
})
