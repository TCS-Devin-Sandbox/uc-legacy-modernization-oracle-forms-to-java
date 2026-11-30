import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { PayrollRun } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Empty, ErrorBanner, Loading, StatusBadge, Tabs } from '../components/ui'
import { formatDate, formatMoney, label, titleCase } from '../format'

// HRMS_PAYROLL: TP_PERIODS, TP_RUNS, TP_DETAILS.
export function PayrollPage() {
  const { can } = useAuth()
  const qc = useQueryClient()
  const periods = useQuery({ queryKey: ['payroll', 'periods'], queryFn: () => api.getPayPeriods() })
  const [periodId, setPeriodId] = useState<number | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const activePeriod = periodId ?? periods.data?.find((p) => p.status === 'OPEN')?.periodId ?? null
  const runs = useQuery({ queryKey: ['payroll', 'runs', activePeriod], queryFn: () => api.getPayrollRuns(activePeriod!), enabled: activePeriod !== null })
  const details = useQuery({ queryKey: ['payroll', 'details', runId], queryFn: () => api.getPayrollDetails(runId!), enabled: runId !== null })
  const refresh = () => qc.invalidateQueries({ queryKey: ['payroll'] })
  const onRun = { onSuccess: (r: PayrollRun) => { setRunId(r.runId); refresh() } }
  const create = useMutation({ mutationFn: (id: number) => api.createPayrollRun(id), ...onRun })
  const calculate = useMutation({ mutationFn: (id: number) => api.calculatePayrollRun(id), ...onRun })
  const approve = useMutation({ mutationFn: (id: number) => api.approvePayrollRun(id), ...onRun })
  const reverse = useMutation({ mutationFn: ({ id, reason }: { id: number; reason: string }) => api.reversePayrollRun(id, reason), ...onRun })
  const error = create.error ?? calculate.error ?? approve.error ?? reverse.error
  const period = periods.data?.find((p) => p.periodId === activePeriod)
  const run = runs.data?.find((r) => r.runId === runId)

  if (!periods.data) return periods.error ? <ErrorBanner error={periods.error} /> : <Loading />

  const periodsTab = (
    <table aria-label="Pay periods">
      <thead><tr><th>Period</th><th>Start</th><th>End</th><th>Pay date</th><th>Status</th></tr></thead>
      <tbody>{periods.data.map((p) => (
        <tr key={p.periodId} className={`selectable ${p.periodId === activePeriod ? 'selected' : ''}`} onClick={() => { setPeriodId(p.periodId); setRunId(null) }}>
          <td>{p.periodName}</td><td>{formatDate(p.periodStartDate)}</td><td>{formatDate(p.periodEndDate)}</td><td>{formatDate(p.payDate)}</td><td><StatusBadge status={p.status} /></td>
        </tr>
      ))}</tbody>
    </table>
  )

  const runsTab = (
    <div>
      <div className="page-header">
        <h3>Runs for {period?.periodName ?? '—'}</h3>
        {can('PAYROLL', 'CREATE') && period && (
          <button type="button" className="primary" disabled={period.status !== 'OPEN' || create.isPending} onClick={() => create.mutate(period.periodId)}>Create run</button>
        )}
      </div>
      {runs.data?.length ? (
        <table aria-label="Payroll runs">
          <thead><tr><th>Run</th><th>Type</th><th>Date</th><th>Status</th><th className="num">Employees</th><th className="num">Gross</th><th className="num">Deductions</th><th className="num">Net</th><th /></tr></thead>
          <tbody>{runs.data.map((r) => (
            <tr key={r.runId} className={`selectable ${r.runId === runId ? 'selected' : ''}`} onClick={() => setRunId(r.runId)}>
              <td>#{r.runId}</td><td>{label(r.runType)}</td><td>{formatDate(r.runDate)}</td><td><StatusBadge status={r.status} /></td>
              <td className="num">{r.employeeCount}</td><td className="num">{formatMoney(r.totalGross)}</td><td className="num">{formatMoney(r.totalDeductions)}</td><td className="num">{formatMoney(r.totalNet)}</td>
              <td onClick={(e) => e.stopPropagation()}>
                <span className="inline">
                  {r.status === 'PENDING' && can('PAYROLL', 'EDIT') && <button type="button" className="small primary" disabled={calculate.isPending} onClick={() => calculate.mutate(r.runId)}>{calculate.isPending ? 'Calculating…' : 'Calculate'}</button>}
                  {r.status === 'CALCULATED' && can('PAYROLL', 'APPROVE') && <button type="button" className="small primary" disabled={approve.isPending} onClick={() => approve.mutate(r.runId)}>Approve</button>}
                  {(r.status === 'CALCULATED' || r.status === 'APPROVED') && can('PAYROLL', 'APPROVE') && (
                    <button type="button" className="small danger" onClick={() => { const reason = window.prompt('Reason for reversal'); if (reason?.trim()) reverse.mutate({ id: r.runId, reason }) }}>Reverse</button>
                  )}
                </span>
              </td>
            </tr>
          ))}</tbody>
        </table>
      ) : <Empty>No payroll runs for this period.</Empty>}
    </div>
  )

  const detailsTab = runId === null ? <Empty>Select a run on the Runs tab to see its details.</Empty> : !details.data ? <Loading /> : details.data.length === 0 ? <Empty>Run #{runId} has not been calculated yet.</Empty> : (
    <div className="table-wrap">
      <h3>Run #{runId} {run && <StatusBadge status={run.status} />}</h3>
      <table aria-label="Payroll details">
        <thead><tr><th>Employee</th><th className="num">Gross</th><th className="num">Federal</th><th className="num">State</th><th className="num">Social security</th><th className="num">Medicare</th><th className="num">Net</th><th>Status</th></tr></thead>
        <tbody>{details.data.map((d) => (
          <tr key={d.detailId}>
            <td>{titleCase(d.empName)}</td><td className="num">{formatMoney(d.gross)}</td><td className="num">{formatMoney(d.federalTax)}</td><td className="num">{formatMoney(d.stateTax)}</td>
            <td className="num">{formatMoney(d.socialSecurity)}</td><td className="num">{formatMoney(d.medicare)}</td><td className="num">{formatMoney(d.net)}</td>
            <td><StatusBadge status={d.status} />{d.errorMessage && <span className="field-error"> {d.errorMessage}</span>}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="muted">Mock calculation uses the legacy 2024 federal brackets with SINGLE filing status (no W-4 data in the seed). The backend will be authoritative.</p>
    </div>
  )

  return (
    <section>
      <h1>Payroll</h1>
      <ErrorBanner error={error} />
      <Tabs key={`${activePeriod}`} initial={runId !== null ? 'details' : 'runs'} tabs={[
        { id: 'periods', label: 'Pay periods', content: periodsTab },
        { id: 'runs', label: 'Runs', content: runsTab },
        { id: 'details', label: 'Details', content: detailsTab },
      ]} />
    </section>
  )
}
