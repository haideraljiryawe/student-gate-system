import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import { useAuth } from '../../context/AuthContext'
import type { RequestDetailOut } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

function toTitleCase(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
function fmt(v: unknown) {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return String(v)
}

export default function ReviewDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [req, setReq] = useState<RequestDetailOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const [decision, setDecision] = useState<'approved' | 'rejected'>('approved')
  const [comment, setComment] = useState('')
  const [signature, setSignature] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const basePath = user?.role && ['advisor', 'dean', 'instructor'].includes(user.role) ? `/${user.role}` : '/reviewer'

  useEffect(() => {
    if (!id) return
    requestsApi
      .get(parseInt(id))
      .then(setReq)
      .catch((err) => setFetchError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  function validate() {
    const errs: Record<string, string> = {}
    if (!signature.trim()) errs.signature = 'Signature is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate() || !req) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await requestsApi.decide(req.id, {
        decision,
        comment: comment.trim() || null,
        signature: signature.trim(),
      })
      navigate(basePath)
    } catch (err) {
      setSubmitError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    )
  }

  if (fetchError || !req) {
    return (
      <div className="max-w-2xl">
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 mb-4">
          {fetchError ?? 'Request not found.'}
        </div>
        <button onClick={() => navigate(basePath)} className="text-sm text-indigo-600 hover:underline">
          ← {t('review.back')}
        </button>
      </div>
    )
  }

  const alreadyDecided = !['submitted', 'under_review'].includes(req.status)

  const formTypeLabel: Record<string, string> = {
    add_drop: 'Add / Drop',
    change_major: 'Change of Major',
    incomplete_grade: 'Incomplete Grade Request',
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <button onClick={() => navigate(basePath)} className="text-sm text-indigo-600 hover:underline mb-3 block">
          ← {t('review.back')}
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">
            {formTypeLabel[req.form_type] ?? req.form_type} — #{req.id}
          </h1>
          <RequestStatusBadge status={req.status} />
        </div>
        <p className="mt-1 text-sm text-gray-500 capitalize">{req.semester} {req.academic_year}</p>
      </div>

      {/* Submitted details */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Submitted Information</h2>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
          {Object.entries(req.details)
            .filter(([, v]) => v !== null && v !== undefined && v !== '')
            .map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-gray-500">{toTitleCase(k)}</dt>
                <dd className="font-medium text-gray-900">{fmt(v)}</dd>
              </div>
            ))}
        </dl>
      </section>

      {/* Course entries */}
      {req.course_entries?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 px-5 py-4 border-b border-gray-100">Course Entries</h2>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Action', 'Course No.', 'Title', 'Cr. Hrs', 'Section'].map((h) => (
                  <th key={h} className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {req.course_entries.map((ce, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold
                      ${ce.action === 'add' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {ce.action}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{ce.course_no}</td>
                  <td className="px-4 py-2">{ce.title}</td>
                  <td className="px-4 py-2">{ce.cr_hrs}</td>
                  <td className="px-4 py-2 text-gray-500">{ce.section ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Prior approvals */}
      {req.approvals?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Prior Approvals</h2>
          <div className="space-y-2">
            {req.approvals.map((a, i) => (
              <div key={i} className="flex items-start gap-3 text-sm py-2 border-b border-gray-100 last:border-0">
                <span className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold flex-shrink-0
                  ${a.decision === 'approved' ? 'bg-green-50 text-green-700' :
                    a.decision === 'rejected' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                  {a.decision}
                </span>
                <div>
                  <p className="font-medium text-gray-900">{a.approver_name} <span className="text-gray-400 font-normal capitalize">({a.approver_role})</span></p>
                  {a.comment && <p className="text-gray-500 text-xs mt-0.5">{a.comment}</p>}
                  {a.decided_at && <p className="text-gray-400 text-xs">{new Date(a.decided_at).toLocaleString()}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Decision form */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">{t('review.decision_section')}</h2>

        {alreadyDecided ? (
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {t('review.already_decided')}
          </p>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Approve / Reject toggle */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDecision('approved')}
                className={`flex-1 rounded-xl py-2.5 text-sm font-semibold border-2 transition-colors
                  ${decision === 'approved'
                    ? 'bg-green-600 border-green-600 text-white'
                    : 'bg-white border-gray-200 text-gray-700 hover:border-green-300'}`}
              >
                ✓ {t('review.approve')}
              </button>
              <button
                type="button"
                onClick={() => setDecision('rejected')}
                className={`flex-1 rounded-xl py-2.5 text-sm font-semibold border-2 transition-colors
                  ${decision === 'rejected'
                    ? 'bg-red-600 border-red-600 text-white'
                    : 'bg-white border-gray-200 text-gray-700 hover:border-red-300'}`}
              >
                ✗ {t('review.reject')}
              </button>
            </div>

            <div>
              <label className={lbl} htmlFor="comment">{t('review.comment')}</label>
              <textarea id="comment" rows={3} className={`${inp} resize-y`}
                value={comment} onChange={(e) => setComment(e.target.value)}
                disabled={submitting} />
            </div>

            <div>
              <label className={lbl} htmlFor="sig">{t('review.signature')}</label>
              <input id="sig" className={`${inp} ${fieldErrors.signature ? 'border-red-400' : ''}`}
                value={signature} onChange={(e) => setSignature(e.target.value)}
                placeholder={t('review.signature_placeholder')} disabled={submitting} />
              {fieldErrors.signature && <p className="mt-1 text-xs text-red-600">{fieldErrors.signature}</p>}
            </div>

            {submitError && (
              <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
                {submitError}
              </div>
            )}

            <button type="submit" disabled={submitting}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed
                ${decision === 'approved' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}>
              {submitting ? t('review.submitting') : t('review.submit_decision')}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
