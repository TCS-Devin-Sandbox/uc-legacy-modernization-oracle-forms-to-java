import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { GoalCategory, PerformanceReview } from '../api/types'
import { Empty, ErrorBanner, Field, Loading, Notice, StatusBadge, Tabs } from '../components/ui'
import { ratingLabel } from '../domain/rules'
import { formatDate, label, titleCase } from '../format'

const CATEGORIES: GoalCategory[] = ['BUSINESS', 'DEVELOPMENT', 'LEADERSHIP', 'INNOVATION', 'COMPLIANCE']

// HRMS_PERFORMANCE: TP_CYCLES, TP_REVIEWS, TP_GOALS.
export function PerformancePage() {
  const team = useQuery({ queryKey: ['perf', 'team'], queryFn: () => api.getReviewsToComplete() })
  return (
    <section>
      <h1>Performance</h1>
      <Tabs tabs={[
        { id: 'mine', label: 'My review & goals', content: <MyReview /> },
        ...(team.data?.length ? [{ id: 'team', label: `Team reviews (${team.data.length})`, content: <TeamReviews reviews={team.data} /> }] : []),
        { id: 'cycles', label: 'Review cycles', content: <Cycles /> },
      ]} />
    </section>
  )
}

function Cycles() {
  const q = useQuery({ queryKey: ['perf', 'cycles'], queryFn: () => api.getReviewCycles() })
  if (!q.data) return <Loading />
  return (
    <table aria-label="Review cycles">
      <thead><tr><th>Cycle</th><th>Year</th><th>Start</th><th>End</th><th>Status</th></tr></thead>
      <tbody>{q.data.map((c) => <tr key={c.cycleId}><td>{c.cycleName}</td><td>{c.cycleYear}</td><td>{formatDate(c.startDate)}</td><td>{formatDate(c.endDate)}</td><td><StatusBadge status={c.status} /></td></tr>)}</tbody>
    </table>
  )
}

function useRefresh() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: ['perf'] })
}

function MyReview() {
  const refresh = useRefresh()
  const q = useQuery({ queryKey: ['perf', 'mine'], queryFn: () => api.getMyReviews() })
  const [text, setText] = useState('')
  const submit = useMutation({ mutationFn: (id: number) => api.submitSelfAssessment(id, text), onSuccess: refresh })
  if (!q.data) return <Loading />
  const review = q.data[0]
  if (!review) return <Empty>You have no review in the open cycle.</Empty>
  const open = review.status === 'NOT_STARTED' || review.status === 'SELF_REVIEW'
  return (
    <div>
      <p>Status: <StatusBadge status={review.status} />{review.overallRating !== null && <> · Rating {review.overallRating} ({review.ratingLabel})</>}</p>
      <h3>Self-assessment</h3>
      {open ? (
        <>
          <textarea aria-label="Self-assessment" style={{ width: '100%' }} value={text} onChange={(e) => setText(e.target.value)} />
          <ErrorBanner error={submit.error} />
          <div className="form-actions"><button type="button" className="primary" disabled={!text.trim() || submit.isPending} onClick={() => submit.mutate(review.reviewId)}>Submit self-assessment</button></div>
        </>
      ) : <p>{review.selfAssessment}</p>}
      {review.managerAssessment && <><h3>Manager assessment</h3><p>{review.managerAssessment}</p></>}
      <Goals reviewId={review.reviewId} editable />
    </div>
  )
}

const goalSchema = z.object({
  goalTitle: z.string().trim().min(1, 'Goal title is required'),
  goalCategory: z.enum(['BUSINESS', 'DEVELOPMENT', 'LEADERSHIP', 'INNOVATION', 'COMPLIANCE']),
  weightPct: z.string().refine((v) => Number(v) > 0 && Number(v) <= 100, 'Weight must be between 1 and 100'),
  targetDate: z.string(),
})
type GoalForm = z.infer<typeof goalSchema>

function Goals({ reviewId, editable }: { reviewId: number; editable: boolean }) {
  const refresh = useRefresh()
  const q = useQuery({ queryKey: ['perf', 'goals', reviewId], queryFn: () => api.getGoals(reviewId) })
  const { register, handleSubmit, reset, formState: { errors } } = useForm<GoalForm>({
    resolver: zodResolver(goalSchema), defaultValues: { goalTitle: '', goalCategory: 'BUSINESS', weightPct: '25', targetDate: '' },
  })
  const add = useMutation({
    mutationFn: (v: GoalForm) => api.addGoal(reviewId, { ...v, weightPct: Number(v.weightPct), targetDate: v.targetDate || null }),
    onSuccess: () => { reset(); refresh() },
  })
  const progress = useMutation({ mutationFn: ({ id, pct }: { id: number; pct: number }) => api.updateGoalProgress(id, pct), onSuccess: refresh })
  const total = q.data?.reduce((s, g) => s + g.weightPct, 0) ?? 0
  return (
    <div>
      <h3>Goals ({total}% weighted)</h3>
      {q.data?.length ? (
        <table aria-label="Goals">
          <thead><tr><th>Goal</th><th>Category</th><th className="num">Weight</th><th>Target</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>{q.data.map((g) => (
            <tr key={g.goalId}>
              <td>{g.goalTitle}</td><td>{label(g.goalCategory)}</td><td className="num">{g.weightPct}%</td><td>{formatDate(g.targetDate)}</td>
              <td>
                {editable ? (
                  <select aria-label={`Progress for ${g.goalTitle}`} value={g.progressPct} onChange={(e) => progress.mutate({ id: g.goalId, pct: Number(e.target.value) })}>
                    {[0, 25, 50, 75, 100].map((p) => <option key={p} value={p}>{p}%</option>)}
                  </select>
                ) : <div className="progress"><span style={{ width: `${g.progressPct}%` }} /></div>}
              </td>
              <td><StatusBadge status={g.status} /></td>
            </tr>
          ))}</tbody>
        </table>
      ) : q.data && <Empty>No goals yet.</Empty>}
      <ErrorBanner error={progress.error} />
      {editable && (
        <form className="inline" style={{ marginTop: '.75rem' }} onSubmit={handleSubmit((v) => add.mutate(v))} noValidate>
          <Field label="New goal" error={errors.goalTitle?.message}><input {...register('goalTitle')} /></Field>
          <Field label="Category"><select {...register('goalCategory')}>{CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
          <Field label="Weight %" error={errors.weightPct?.message}><input type="number" min="1" max="100" {...register('weightPct')} /></Field>
          <Field label="Target date"><input type="date" {...register('targetDate')} /></Field>
          <button type="submit" disabled={add.isPending}>Add goal</button>
        </form>
      )}
      <ErrorBanner error={add.error} />
    </div>
  )
}

function TeamReviews({ reviews }: { reviews: PerformanceReview[] }) {
  const [selected, setSelected] = useState<number | null>(null)
  const review = reviews.find((r) => r.reviewId === selected)
  return (
    <div className="split">
      <table aria-label="Team reviews">
        <thead><tr><th>Employee</th><th>Status</th><th className="num">Rating</th></tr></thead>
        <tbody>{reviews.map((r) => (
          <tr key={r.reviewId} className={`selectable ${r.reviewId === selected ? 'selected' : ''}`} onClick={() => setSelected(r.reviewId)}>
            <td>{titleCase(r.empName)}</td><td><StatusBadge status={r.status} /></td><td className="num">{r.overallRating ?? ''}</td>
          </tr>
        ))}</tbody>
      </table>
      <div>{review ? <ManagerReview key={review.reviewId} review={review} /> : <Empty>Select an employee to review.</Empty>}</div>
    </div>
  )
}

function ManagerReview({ review }: { review: PerformanceReview }) {
  const refresh = useRefresh()
  const [rating, setRating] = useState('3')
  const [text, setText] = useState('')
  const submit = useMutation({ mutationFn: () => api.submitManagerReview(review.reviewId, Number(rating), text), onSuccess: refresh })
  return (
    <div>
      <h3>{titleCase(review.empName)}</h3>
      <p><strong>Self-assessment:</strong> {review.selfAssessment ?? <span className="muted">Not submitted yet.</span>}</p>
      {review.status === 'MANAGER_REVIEW' ? (
        <>
          <div className="inline">
            <Field label="Overall rating (1–5)"><input type="number" min="1" max="5" step="0.5" value={rating} onChange={(e) => setRating(e.target.value)} /></Field>
            <span className="muted">{Number(rating) >= 1 && Number(rating) <= 5 ? ratingLabel(Number(rating)) : 'Rating must be between 1.0 and 5.0'}</span>
          </div>
          <Field label="Manager assessment"><textarea value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <ErrorBanner error={submit.error} />
          <div className="form-actions"><button type="button" className="primary" disabled={submit.isPending} onClick={() => submit.mutate()}>Complete review</button></div>
        </>
      ) : review.status === 'COMPLETED' ? <Notice>Completed — rating {review.overallRating} ({review.ratingLabel}).</Notice> : null}
      <Goals reviewId={review.reviewId} editable={false} />
    </div>
  )
}
