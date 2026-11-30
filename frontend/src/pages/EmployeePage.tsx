import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useLookups } from '../api/hooks'
import type { Employee, EmployeeInput, EmployeeSearchCriteria, Lookups } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Empty, ErrorBanner, Field, Loading, Notice, StatusBadge, Tabs } from '../components/ui'
import { EMAIL_PATTERN, HIRE_DATE_MAX_FUTURE_DAYS, addDays, todayIso } from '../domain/rules'
import { formatDate, formatMoney, label, personName, titleCase } from '../format'

const STATUSES = ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED']
const TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']
const optional = z.string().trim().optional()

// HRMS_EMPLOYEE validation triggers (BR-EMP-001..005, BR-EMP-022).
const employeeSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().refine((v) => v === '' || EMAIL_PATTERN.test(v), 'Invalid email format'),
  phoneWork: optional, phoneMobile: optional,
  addressLine1: optional, addressLine2: optional, city: optional, stateProvince: optional, postalCode: optional,
  dateOfBirth: optional, gender: optional, maritalStatus: optional,
  hireDate: z.string().min(1, 'Hire date is required').refine(
    (v) => v <= addDays(todayIso(), HIRE_DATE_MAX_FUTURE_DAYS),
    `Hire date cannot be more than ${HIRE_DATE_MAX_FUTURE_DAYS} days in the future`,
  ),
  deptId: z.string().min(1, 'Department is required'),
  jobId: z.string().min(1, 'Job title is required'),
  managerEmpId: optional, locationCode: optional,
  employmentType: z.string().min(1),
  startingSalary: z.string().refine((v) => v === '' || Number(v) > 0, 'Salary must be positive'),
})
type EmployeeForm = z.infer<typeof employeeSchema>

function toForm(e?: Employee): EmployeeForm {
  const s = (v: unknown) => (v == null ? '' : String(v))
  return {
    firstName: titleCase(e?.firstName), lastName: titleCase(e?.lastName), email: s(e?.email),
    phoneWork: s(e?.phoneWork), phoneMobile: s(e?.phoneMobile), addressLine1: s(e?.addressLine1), addressLine2: s(e?.addressLine2),
    city: s(e?.city), stateProvince: s(e?.stateProvince), postalCode: s(e?.postalCode), dateOfBirth: s(e?.dateOfBirth),
    gender: s(e?.gender), maritalStatus: s(e?.maritalStatus), hireDate: e?.hireDate ?? todayIso(), deptId: s(e?.deptId),
    jobId: s(e?.jobId), managerEmpId: s(e?.managerEmpId), locationCode: s(e?.locationCode),
    employmentType: e?.employmentType ?? 'FULL_TIME', startingSalary: '',
  }
}

function toInput(f: EmployeeForm): EmployeeInput {
  const n = (v?: string) => (v ? v : null)
  return {
    firstName: f.firstName, lastName: f.lastName, email: n(f.email), phoneWork: n(f.phoneWork), phoneMobile: n(f.phoneMobile),
    addressLine1: n(f.addressLine1), addressLine2: n(f.addressLine2), city: n(f.city), stateProvince: n(f.stateProvince),
    postalCode: n(f.postalCode), dateOfBirth: n(f.dateOfBirth), gender: n(f.gender), maritalStatus: n(f.maritalStatus),
    hireDate: f.hireDate, deptId: Number(f.deptId), jobId: Number(f.jobId),
    managerEmpId: f.managerEmpId ? Number(f.managerEmpId) : null, locationCode: n(f.locationCode),
    employmentType: f.employmentType, startingSalary: f.startingSalary ? Number(f.startingSalary) : null,
  }
}

export function EmployeePage() {
  const { can } = useAuth()
  const lookups = useLookups()
  const [criteria, setCriteria] = useState<EmployeeSearchCriteria>({ employmentStatus: 'ACTIVE' })
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const results = useQuery({ queryKey: ['employees', criteria], queryFn: () => api.searchEmployees(criteria) })
  const all = useQuery({ queryKey: ['employees', 'all'], queryFn: () => api.searchEmployees({ employmentStatus: 'ACTIVE' }) })

  if (!lookups.data) return <Loading />
  const L = lookups.data
  const deptName = (id: number) => L.departments.find((d) => d.deptId === id)?.name ?? ''

  return (
    <section>
      <div className="page-header">
        <h1>Employees</h1>
        {can('EMPLOYEE', 'CREATE') && (
          <button type="button" className="primary" onClick={() => { setCreating(true); setSelectedId(null) }}>New employee</button>
        )}
      </div>
      <div className="split">
        <div className="card">
          <SearchForm lookups={L} onSearch={setCriteria} />
          <ErrorBanner error={results.error} />
          {results.isLoading ? <Loading /> : (
            <div className="table-wrap">
              <table aria-label="Employee search results">
                <thead><tr><th>Number</th><th>Name</th><th>Department</th><th>Status</th></tr></thead>
                <tbody>
                  {results.data?.map((e) => (
                    <tr key={e.empId} className={`selectable ${e.empId === selectedId ? 'selected' : ''}`}
                      onClick={() => { setSelectedId(e.empId); setCreating(false) }}>
                      <td>{e.empNumber}</td><td>{personName(e)}</td><td>{deptName(e.deptId)}</td>
                      <td><StatusBadge status={e.employmentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {results.data?.length === 0 && <Empty>No employees match the search.</Empty>}
            </div>
          )}
        </div>
        <div>
          {creating && (
            <div className="card">
              <h2>New employee</h2>
              <EmployeeEditor lookups={L} managers={all.data ?? []} onSaved={(e) => { setCreating(false); setSelectedId(e.empId) }} onCancel={() => setCreating(false)} />
            </div>
          )}
          {!creating && selectedId !== null && <EmployeeDetail id={selectedId} lookups={L} managers={all.data ?? []} />}
          {!creating && selectedId === null && <div className="card"><Empty>Select an employee to see their record.</Empty></div>}
        </div>
      </div>
    </section>
  )
}

function SearchForm({ lookups, onSearch }: { lookups: Lookups; onSearch: (c: EmployeeSearchCriteria) => void }) {
  const { register, handleSubmit } = useForm({ defaultValues: { lastName: '', firstName: '', deptId: '', employmentStatus: 'ACTIVE' } })
  return (
    <form role="search" className="form-grid" onSubmit={handleSubmit((v) => onSearch({ ...v, deptId: v.deptId ? Number(v.deptId) : undefined }))}>
      <Field label="Last name"><input {...register('lastName')} /></Field>
      <Field label="First name"><input {...register('firstName')} /></Field>
      <Field label="Department">
        <select {...register('deptId')}>
          <option value="">All</option>
          {lookups.departments.map((d) => <option key={d.deptId} value={d.deptId}>{d.name}</option>)}
        </select>
      </Field>
      <Field label="Status">
        <select {...register('employmentStatus')}>
          <option value="">All</option>
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
      </Field>
      <div className="form-actions"><button type="submit">Search</button></div>
    </form>
  )
}

function EmployeeEditor({ employee, lookups, managers, onSaved, onCancel }: {
  employee?: Employee; lookups: Lookups; managers: Employee[]; onSaved: (e: Employee) => void; onCancel?: () => void
}) {
  const qc = useQueryClient()
  const { can } = useAuth()
  const editable = employee ? can('EMPLOYEE', 'EDIT') : can('EMPLOYEE', 'CREATE')
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema), defaultValues: toForm(employee),
  })
  const save = useMutation({
    mutationFn: (f: EmployeeForm) => {
      const input = toInput(f)
      if (!employee) return api.createEmployee(input)
      const { startingSalary: _ignored, ...rest } = input
      void _ignored
      return api.updateEmployee(employee.empId, rest)
    },
    onSuccess: (e) => { qc.invalidateQueries({ queryKey: ['employees'] }); qc.invalidateQueries({ queryKey: ['employee', e.empId] }); onSaved(e) },
  })
  const disabled = !editable || employee?.employmentStatus === 'TERMINATED'
  return (
    <form onSubmit={handleSubmit((f) => save.mutate(f))} noValidate>
      <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: 0 }}>
        <h3>Personal</h3>
        <div className="form-grid">
          <Field label="First name *" error={errors.firstName?.message}><input {...register('firstName')} /></Field>
          <Field label="Last name *" error={errors.lastName?.message}><input {...register('lastName')} /></Field>
          <Field label="Email" error={errors.email?.message}><input type="email" {...register('email')} /></Field>
          <Field label="Date of birth"><input type="date" {...register('dateOfBirth')} /></Field>
          <Field label="Gender">
            <select {...register('gender')}><option value="" /><option value="M">Male</option><option value="F">Female</option><option value="O">Other</option></select>
          </Field>
          <Field label="Marital status">
            <select {...register('maritalStatus')}><option value="" />{['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED'].map((m) => <option key={m} value={m}>{label(m)}</option>)}</select>
          </Field>
          <Field label="Work phone"><input {...register('phoneWork')} /></Field>
          <Field label="Mobile phone"><input {...register('phoneMobile')} /></Field>
          <Field label="Address line 1"><input {...register('addressLine1')} /></Field>
          <Field label="Address line 2"><input {...register('addressLine2')} /></Field>
          <Field label="City"><input {...register('city')} /></Field>
          <Field label="State"><input {...register('stateProvince')} /></Field>
          <Field label="Postal code"><input {...register('postalCode')} /></Field>
        </div>
        <h3>Job</h3>
        <div className="form-grid">
          <Field label="Hire date *" error={errors.hireDate?.message}><input type="date" {...register('hireDate')} /></Field>
          <Field label="Department *" error={errors.deptId?.message}>
            <select {...register('deptId')}><option value="" />{lookups.departments.filter((d) => d.active).map((d) => <option key={d.deptId} value={d.deptId}>{d.name}</option>)}</select>
          </Field>
          <Field label="Job title *" error={errors.jobId?.message}>
            <select {...register('jobId')}><option value="" />{lookups.jobTitles.filter((j) => j.active).map((j) => <option key={j.jobId} value={j.jobId}>{j.title}</option>)}</select>
          </Field>
          <Field label="Manager">
            <select {...register('managerEmpId')}><option value="">None</option>{managers.filter((m) => m.empId !== employee?.empId).map((m) => <option key={m.empId} value={m.empId}>{personName(m)}</option>)}</select>
          </Field>
          <Field label="Location">
            <select {...register('locationCode')}><option value="">Department default</option>{lookups.locations.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
          </Field>
          <Field label="Employment type">
            <select {...register('employmentType')}>{TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select>
          </Field>
          {!employee && <Field label="Starting annual salary" error={errors.startingSalary?.message}><input type="number" min="0" step="100" {...register('startingSalary')} /></Field>}
        </div>
      </fieldset>
      <ErrorBanner error={save.error} />
      {save.isSuccess && employee && <Notice>Employee saved.</Notice>}
      {!disabled && (
        <div className="form-actions">
          <button type="submit" className="primary" disabled={save.isPending || (!!employee && !isDirty)}>{employee ? 'Save changes' : 'Hire employee'}</button>
          {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
        </div>
      )}
    </form>
  )
}

function EmployeeDetail({ id, lookups, managers }: { id: number; lookups: Lookups; managers: Employee[] }) {
  const emp = useQuery({ queryKey: ['employee', id], queryFn: () => api.getEmployee(id) })
  if (emp.error) return <ErrorBanner error={emp.error} />
  if (!emp.data) return <Loading />
  const e = emp.data
  const job = lookups.jobTitles.find((j) => j.jobId === e.jobId)
  return (
    <div className="card">
      <div className="page-header">
        <div>
          <h2>{personName(e)} <StatusBadge status={e.employmentStatus} /></h2>
          <p className="muted">{e.empNumber} · {job?.title} · hired {formatDate(e.hireDate)}{e.terminationDate ? ` · terminated ${formatDate(e.terminationDate)}` : ''}</p>
        </div>
      </div>
      <Tabs key={id} tabs={[
        { id: 'details', label: 'Personal & job', content: <EmployeeEditor key={`${id}-${e.employmentStatus}-${e.deptId}`} employee={e} lookups={lookups} managers={managers} onSaved={() => undefined} /> },
        { id: 'actions', label: 'Transfer / terminate', content: <EmployeeActions employee={e} lookups={lookups} managers={managers} /> },
        { id: 'salary', label: 'Salary history', content: <SalaryHistory id={id} /> },
        { id: 'dependents', label: 'Dependents', content: <Empty>Dependents (TP_DEPENDENTS) are not in docs/api-design.md yet; this tab will be wired when the endpoint exists.</Empty> },
        { id: 'history', label: 'History', content: <EmploymentHistory id={id} /> },
      ]} />
    </div>
  )
}

function EmployeeActions({ employee, lookups, managers }: { employee: Employee; lookups: Lookups; managers: Employee[] }) {
  const { can } = useAuth()
  const qc = useQueryClient()
  const refresh = () => { qc.invalidateQueries({ queryKey: ['employees'] }); qc.invalidateQueries({ queryKey: ['employee', employee.empId] }); qc.invalidateQueries({ queryKey: ['history', employee.empId] }) }
  const transferForm = useForm({ defaultValues: { newDeptId: '', newManagerEmpId: '', effectiveDate: todayIso(), reason: '' } })
  const terminateForm = useForm({ defaultValues: { terminationDate: todayIso(), reason: '', notes: '' } })
  const transfer = useMutation({
    mutationFn: (v: { newDeptId: string; newManagerEmpId: string; effectiveDate: string; reason: string }) =>
      api.transferEmployee(employee.empId, { newDeptId: Number(v.newDeptId), newManagerEmpId: v.newManagerEmpId ? Number(v.newManagerEmpId) : null, effectiveDate: v.effectiveDate, reason: v.reason }),
    onSuccess: refresh,
  })
  const terminate = useMutation({
    mutationFn: (v: { terminationDate: string; reason: string; notes: string }) => api.terminateEmployee(employee.empId, v),
    onSuccess: refresh,
  })
  if (!can('EMPLOYEE', 'EDIT')) return <Empty>You do not have permission to transfer or terminate employees.</Empty>
  if (employee.employmentStatus === 'TERMINATED') return <Empty>This employee is terminated.</Empty>
  return (
    <div>
      <h3>Transfer</h3>
      <form className="inline" onSubmit={transferForm.handleSubmit((v) => transfer.mutate(v))}>
        <Field label="New department">
          <select required {...transferForm.register('newDeptId')}><option value="" />{lookups.departments.filter((d) => d.active && d.deptId !== employee.deptId).map((d) => <option key={d.deptId} value={d.deptId}>{d.name}</option>)}</select>
        </Field>
        <Field label="New manager">
          <select {...transferForm.register('newManagerEmpId')}><option value="">Keep current</option>{managers.filter((m) => m.empId !== employee.empId).map((m) => <option key={m.empId} value={m.empId}>{personName(m)}</option>)}</select>
        </Field>
        <Field label="Effective date"><input type="date" required {...transferForm.register('effectiveDate')} /></Field>
        <Field label="Reason"><input {...transferForm.register('reason')} /></Field>
        <button type="submit" disabled={transfer.isPending}>Transfer</button>
      </form>
      <ErrorBanner error={transfer.error} />
      {transfer.isSuccess && <Notice>Employee transferred.</Notice>}

      <h3>Terminate</h3>
      <form className="inline" onSubmit={terminateForm.handleSubmit((v) => { if (window.confirm(`Terminate ${personName(employee)}? Pending leave requests will be cancelled.`)) terminate.mutate(v) })}>
        <Field label="Termination date"><input type="date" required {...terminateForm.register('terminationDate')} /></Field>
        <Field label="Reason"><input required {...terminateForm.register('reason')} /></Field>
        <Field label="Notes"><input {...terminateForm.register('notes')} /></Field>
        <button type="submit" className="danger" disabled={terminate.isPending}>Terminate</button>
      </form>
      <ErrorBanner error={terminate.error} />
    </div>
  )
}

function SalaryHistory({ id }: { id: number }) {
  const q = useQuery({ queryKey: ['salary', id], queryFn: () => api.getSalaryHistory(id) })
  if (q.error) return <ErrorBanner error={q.error} />
  if (!q.data) return <Loading />
  if (q.data.length === 0) return <Empty>No salary records.</Empty>
  return (
    <table aria-label="Salary history">
      <thead><tr><th>Effective</th><th>End</th><th className="num">Annual salary</th><th>Reason</th></tr></thead>
      <tbody>{q.data.map((s) => (
        <tr key={s.salaryId}><td>{formatDate(s.effectiveDate)}</td><td>{formatDate(s.endDate) || 'Current'}</td><td className="num">{formatMoney(s.baseSalary)}</td><td>{label(s.changeReason)}</td></tr>
      ))}</tbody>
    </table>
  )
}

function EmploymentHistory({ id }: { id: number }) {
  const q = useQuery({ queryKey: ['history', id], queryFn: () => api.getEmploymentHistory(id) })
  if (q.error) return <ErrorBanner error={q.error} />
  if (!q.data) return <Loading />
  return (
    <ul className="timeline">
      {q.data.map((h) => (
        <li key={h.histId}><strong>{label(h.changeType)}</strong> · {formatDate(h.effectiveDate)}<br /><span className="muted">{h.description} (by {h.createdBy})</span></li>
      ))}
    </ul>
  )
}
