import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useLookups } from '../api/hooks'
import type { LeaveRequest } from '../api/types'
import { Empty, ErrorBanner, Field, Loading, Notice, StatusBadge, Tabs } from '../components/ui'
import { LEAVE_MAX_PAST_DAYS, addDays, parseIsoDate, toIsoDate, todayIso } from '../domain/rules'
import { formatDate, titleCase } from '../format'

// HRMS_LEAVE: TP_MY_REQUESTS, TP_NEW_REQUEST, TP_APPROVALS, TP_CALENDAR.
export function LeavePage() {
  const balances = useQuery({ queryKey: ['leave', 'balances'], queryFn: () => api.getLeaveBalances() })
  const approvals = useQuery({ queryKey: ['leave', 'approvals'], queryFn: () => api.getPendingApprovals() })
  return (
    <section>
      <h1>Leave</h1>
      <ErrorBanner error={balances.error} />
      <div className="stats" aria-label="Leave balances">
        {balances.data?.map((b) => (
          <div key={b.leaveTypeId} className="card stat">
            <div className="value">{b.available}</div>
            <div className="name">{b.leaveTypeName} days available</div>
            <div className="muted">{b.openingBalance} opening + {b.accrued} accrued − {b.used} used − {b.pending} pending</div>
          </div>
        ))}
      </div>
      <Tabs tabs={[
        { id: 'mine', label: 'My requests', content: <MyRequests /> },
        { id: 'new', label: 'New request', content: <NewRequest /> },
        { id: 'approvals', label: `Approvals${approvals.data?.length ? ` (${approvals.data.length})` : ''}`, content: <Approvals /> },
        { id: 'calendar', label: 'Team calendar', content: <TeamCalendar /> },
      ]} />
    </section>
  )
}

function useRefreshLeave() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['leave'] })
}

function RequestTable({ rows, showEmployee, actions }: { rows: LeaveRequest[]; showEmployee?: boolean; actions: (r: LeaveRequest) => React.ReactNode }) {
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{showEmployee && <th>Employee</th>}<th>Type</th><th>From</th><th>To</th><th className="num">Days</th><th>Status</th><th>Reason</th><th /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.requestId}>
            {showEmployee && <td>{titleCase(r.empName)}</td>}
            <td>{r.leaveTypeName}</td><td>{formatDate(r.startDate)}</td><td>{formatDate(r.endDate)}</td>
            <td className="num">{r.totalDays}{r.halfDay ? ` (${r.halfDayPeriod})` : ''}</td>
            <td><StatusBadge status={r.status} /></td><td>{r.reason}</td><td>{actions(r)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function MyRequests() {
  const refresh = useRefreshLeave()
  const q = useQuery({ queryKey: ['leave', 'mine'], queryFn: () => api.getMyLeaveRequests() })
  const cancel = useMutation({ mutationFn: (id: number) => api.cancelLeaveRequest(id), onSuccess: refresh })
  if (!q.data) return <Loading />
  if (q.data.length === 0) return <Empty>You have no leave requests.</Empty>
  return (
    <>
      <ErrorBanner error={cancel.error} />
      <RequestTable rows={q.data} actions={(r) => (r.status === 'PENDING' || r.status === 'APPROVED') && (
        <button type="button" className="small danger" disabled={cancel.isPending} onClick={() => cancel.mutate(r.requestId)}>Cancel</button>
      )} />
    </>
  )
}

// BR-LV-003, BR-LV-004, BR-LV-006
const requestSchema = z.object({
  leaveTypeId: z.string().min(1, 'Leave type is required'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  halfDay: z.boolean(),
  halfDayPeriod: z.enum(['AM', 'PM']),
  reason: z.string().max(500),
}).refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, { path: ['endDate'], message: 'End date must be on or after start date' })
  .refine((v) => !v.startDate || v.startDate >= addDays(todayIso(), -LEAVE_MAX_PAST_DAYS), { path: ['startDate'], message: `Start date cannot be more than ${LEAVE_MAX_PAST_DAYS} days in the past` })
  .refine((v) => !v.halfDay || v.startDate === v.endDate, { path: ['endDate'], message: 'A half-day request must start and end on the same day' })
type RequestForm = z.infer<typeof requestSchema>

function NewRequest() {
  const lookups = useLookups()
  const refresh = useRefreshLeave()
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<RequestForm>({
    resolver: zodResolver(requestSchema),
    defaultValues: { leaveTypeId: '', startDate: '', endDate: '', halfDay: false, halfDayPeriod: 'AM', reason: '' },
  })
  const [start, end, halfDay] = watch(['startDate', 'endDate', 'halfDay'])
  const preview = useQuery({
    queryKey: ['leave', 'preview', start, end, halfDay],
    queryFn: () => api.previewLeaveDays(start, end, halfDay),
    enabled: !!start && !!end && start <= end && (!halfDay || start === end),
  })
  const submit = useMutation({
    mutationFn: (v: RequestForm) => api.submitLeaveRequest({ ...v, leaveTypeId: Number(v.leaveTypeId) }),
    onSuccess: () => { refresh(); reset() },
  })
  return (
    <form onSubmit={handleSubmit((v) => submit.mutate(v))} noValidate>
      <div className="form-grid">
        <Field label="Leave type *" error={errors.leaveTypeId?.message}>
          <select {...register('leaveTypeId')}>
            <option value="" />
            {lookups.data?.leaveTypes.map((t) => <option key={t.leaveTypeId} value={t.leaveTypeId}>{t.name}{t.requiresApproval ? '' : ' (no approval needed)'}</option>)}
          </select>
        </Field>
        <Field label="Start date *" error={errors.startDate?.message}><input type="date" {...register('startDate')} /></Field>
        <Field label="End date *" error={errors.endDate?.message}><input type="date" {...register('endDate')} /></Field>
        <Field label="Half day"><span className="inline"><input type="checkbox" {...register('halfDay')} />
          <select disabled={!halfDay} {...register('halfDayPeriod')} aria-label="Half-day period"><option value="AM">Morning</option><option value="PM">Afternoon</option></select></span>
        </Field>
      </div>
      <Field label="Reason" error={errors.reason?.message}><textarea {...register('reason')} /></Field>
      <p className="muted" aria-live="polite">
        {preview.data !== undefined ? `Working days requested: ${preview.data}` : 'Pick dates to see the number of working days (weekends and holidays are excluded).'}
      </p>
      <ErrorBanner error={submit.error ?? preview.error} />
      {submit.data && <Notice>Request submitted — status {submit.data.status}, {submit.data.totalDays} day(s).</Notice>}
      <div className="form-actions"><button type="submit" className="primary" disabled={submit.isPending}>Submit request</button></div>
    </form>
  )
}

function Approvals() {
  const refresh = useRefreshLeave()
  const q = useQuery({ queryKey: ['leave', 'approvals'], queryFn: () => api.getPendingApprovals() })
  const [rejecting, setRejecting] = useState<number | null>(null)
  const [reason, setReason] = useState('')
  const approve = useMutation({ mutationFn: (id: number) => api.approveLeaveRequest(id), onSuccess: refresh })
  const reject = useMutation({ mutationFn: (id: number) => api.rejectLeaveRequest(id, reason), onSuccess: () => { setRejecting(null); setReason(''); refresh() } })
  if (!q.data) return <Loading />
  if (q.data.length === 0) return <Empty>No requests are waiting for your approval.</Empty>
  return (
    <>
      <ErrorBanner error={approve.error ?? reject.error} />
      <RequestTable rows={q.data} showEmployee actions={(r) => rejecting === r.requestId ? (
        <span className="inline">
          <input aria-label="Rejection reason" placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button type="button" className="small danger" disabled={!reason.trim() || reject.isPending} onClick={() => reject.mutate(r.requestId)}>Confirm reject</button>
          <button type="button" className="small" onClick={() => setRejecting(null)}>Back</button>
        </span>
      ) : (
        <span className="inline">
          <button type="button" className="small primary" disabled={approve.isPending} onClick={() => approve.mutate(r.requestId)}>Approve</button>
          <button type="button" className="small danger" onClick={() => setRejecting(r.requestId)}>Reject</button>
        </span>
      )} />
    </>
  )
}

function TeamCalendar() {
  const [month, setMonth] = useState(todayIso().slice(0, 7))
  const q = useQuery({ queryKey: ['leave', 'calendar', month], queryFn: () => api.getTeamCalendar(month) })
  const first = parseIsoDate(`${month}-01`)
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => toIsoDate(new Date(first.getFullYear(), first.getMonth(), i + 1)))]
  return (
    <div>
      <div className="inline" style={{ marginBottom: '.75rem' }}>
        <Field label="Month"><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></Field>
      </div>
      <ErrorBanner error={q.error} />
      <div className="calendar" aria-label="Team leave calendar">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="dow">{d}</div>)}
        {cells.map((iso, i) => iso === null ? <div key={`b${i}`} /> : (
          <div key={iso} className={`day ${[0, 6].includes(parseIsoDate(iso).getDay()) ? 'weekend' : ''}`}>
            <span className="num">{Number(iso.slice(8))}</span>
            {q.data?.filter((r) => r.startDate <= iso && iso <= r.endDate).map((r) => (
              <span key={r.requestId} className={`entry ${r.status === 'PENDING' ? 'pending' : ''}`} title={`${titleCase(r.empName)} – ${r.leaveTypeName} (${r.status})`}>
                {titleCase(r.empName)}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
