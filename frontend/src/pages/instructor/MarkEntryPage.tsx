import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import ApprovalStepper from '../../components/ApprovalStepper'
import RequestStudentPanel from '../../components/RequestStudentPanel'
import RequestAttachmentsPanel from '../../components/RequestAttachmentsPanel'
import type { RequestDetailOut } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

function toTitleCase(s: string) { return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) }
function fmt(v: unknown) { if (v === null || v === undefined) return '—'; if (typeof v === 'boolean') return v ? 'Yes' : 'No'; return String(v) }

export default function MarkEntryPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [req, setReq] = useState<RequestDetailOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const [midterm, setMidterm] = useState('')
  const [participation, setParticipation] = useState('')
  const [project, setProject] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!id) return
    requestsApi.get(parseInt(id))
      .then((r) => {
        setReq(r)
        // Pre-fill if marks already entered
        if (r.details.midterm !== undefined) setMidterm(String(r.details.midterm))
        if (r.details.participation !== undefined) setParticipation(String(r.details.participation))
        if (r.details.project !== undefined) setProject(String(r.details.project))
      })
      .catch((err) => setFetchError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  const marksAlreadyEntered =
    req?.details.midterm !== undefined &&
    req?.details.midterm !== null

  function validate() {
    const errs: Record<string, string> = {}
    if (!midterm.trim() || isNaN(parseFloat(midterm)) || parseFloat(midterm) < 0)
      errs.midterm = 'Valid midterm score required (≥ 0)'
    if (!participation.trim() || isNaN(parseFloat(participation)) || parseFloat(participation) < 0)
      errs.participation = 'Valid participation score required (≥ 0)'
    if (!project.trim() || isNaN(parseFloat(project)) || parseFloat(project) < 0)
      errs.project = 'Valid project score required (≥ 0)'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate() || !req) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await requestsApi.enterMarks(req.id, {
        midterm: parseFloat(midterm),
        participation: parseFloat(participation),
        project: parseFloat(project),
      })
      navigate('/instructor')
    } catch (err) {
      setSubmitError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
    </div>
  )

  if (fetchError || !req) return (
    <div className="max-w-2xl">
      <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 mb-4">
        {fetchError ?? 'Request not found.'}
      </div>
      <button onClick={() => navigate('/instructor')} className="text-sm text-indigo-600 hover:underline">
        ← {t('instructor.back')}
      </button>
    </div>
  )

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <button onClick={() => navigate('/instructor')} className="text-sm text-indigo-600 hover:underline mb-3 block">
          ← {t('instructor.back')}
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">
            Incomplete Grade Request — #{req.id}
          </h1>
          <RequestStatusBadge status={req.status} />
        </div>
        <p className="mt-1 text-sm text-gray-500 capitalize">{req.semester} {req.academic_year}</p>
      </div>

      {/* Student information */}
      <RequestStudentPanel student={req.student} />

      {/* Student submission details */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Student Submission</h2>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
          {Object.entries(req.details)
            .filter(([k, v]) => v !== null && v !== undefined && v !== '' && !['midterm', 'participation', 'project'].includes(k))
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-gray-500">{toTitleCase(k)}</dt>
                <dd className="font-medium text-gray-900">{fmt(v)}</dd>
              </div>
            ))}
        </dl>
      </section>

      {/* Attachments */}
      <RequestAttachmentsPanel attachments={req.attachments ?? []} />

      {/* Approval timeline */}
      {req.approvals?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-5">Approval Timeline</h2>
          <ApprovalStepper approvals={req.approvals} />
        </section>
      )}

      {/* Marks entry form */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-1">{t('marks.section_title')}</h2>
        <p className="text-xs text-gray-500 mb-5">{t('marks.to_be_filled_instructor')}</p>

        {marksAlreadyEntered && (
          <div className="mb-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-700">
            {t('marks.already_entered')}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={lbl} htmlFor="mid">{t('marks.midterm')}</label>
              <input id="mid" type="number" step="0.01" min="0"
                className={`${inp} ${fieldErrors.midterm ? 'border-red-400' : ''}`}
                value={midterm} onChange={(e) => setMidterm(e.target.value)}
                placeholder="0.0" disabled={submitting} />
              {fieldErrors.midterm && <p className="mt-1 text-xs text-red-600">{fieldErrors.midterm}</p>}
            </div>
            <div>
              <label className={lbl} htmlFor="par">{t('marks.participation')}</label>
              <input id="par" type="number" step="0.01" min="0"
                className={`${inp} ${fieldErrors.participation ? 'border-red-400' : ''}`}
                value={participation} onChange={(e) => setParticipation(e.target.value)}
                placeholder="0.0" disabled={submitting} />
              {fieldErrors.participation && <p className="mt-1 text-xs text-red-600">{fieldErrors.participation}</p>}
            </div>
            <div>
              <label className={lbl} htmlFor="proj">{t('marks.project')}</label>
              <input id="proj" type="number" step="0.01" min="0"
                className={`${inp} ${fieldErrors.project ? 'border-red-400' : ''}`}
                value={project} onChange={(e) => setProject(e.target.value)}
                placeholder="0.0" disabled={submitting} />
              {fieldErrors.project && <p className="mt-1 text-xs text-red-600">{fieldErrors.project}</p>}
            </div>
          </div>

          {submitError && (
            <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">{submitError}</div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={submitting}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors">
              {submitting ? t('marks.submitting') : t('marks.submit')}
            </button>
            <button type="button" onClick={() => navigate('/instructor')} disabled={submitting}
              className="rounded-xl bg-white border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
