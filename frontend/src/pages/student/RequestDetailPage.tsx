import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import type { RequestDetailOut } from '../../types/request'

// ── Helpers ───────────────────────────────────────────────────────────────────

function toTitleCase(str: string) {
  return str.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return String(v)
}

// ── Sub-components ────────────────────────────────────────────────────────────

function DetailsGrid({ details }: { details: Record<string, unknown> }) {
  const entries = Object.entries(details).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  )
  if (entries.length === 0) return null
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
      {entries.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-gray-500">{toTitleCase(k)}</dt>
          <dd className="font-medium text-gray-900">{formatValue(v)}</dd>
        </div>
      ))}
    </dl>
  )
}

function ApprovalTimeline({ approvals }: { approvals: RequestDetailOut['approvals'] }) {
  const { t } = useTranslation()
  if (!approvals?.length) {
    return <p className="text-sm text-gray-400">{t('requests.no_approvals')}</p>
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[460px]">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-200">
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              {t('requests.col_approver')}
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              {t('requests.col_decision')}
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              {t('requests.col_comment')}
            </th>
            <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
              {t('requests.col_date')}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {approvals.map((a, i) => (
            <tr key={i} className="hover:bg-gray-50">
              <td className="px-4 py-2">
                <span className="font-medium text-gray-900">{a.approver_name}</span>
                <span className="ml-1.5 text-xs text-gray-400 capitalize">({a.approver_role})</span>
              </td>
              <td className="px-4 py-2">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold
                    ${a.decision === 'approved' ? 'bg-green-50 text-green-700' :
                      a.decision === 'rejected' ? 'bg-red-50 text-red-700' :
                      'bg-gray-100 text-gray-600'}`}
                >
                  {a.decision}
                </span>
              </td>
              <td className="px-4 py-2 text-gray-600">{a.comment ?? '—'}</td>
              <td className="px-4 py-2 text-gray-500 text-xs">
                {a.decided_at ? new Date(a.decided_at).toLocaleString() : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function RequestDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [req, setReq] = useState<RequestDetailOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    requestsApi
      .get(parseInt(id))
      .then(setReq)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    )
  }

  if (error || !req) {
    return (
      <div className="max-w-2xl">
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 mb-4">
          {error ?? 'Request not found.'}
        </div>
        <button onClick={() => navigate(-1)} className="text-sm text-indigo-600 hover:underline">
          ← {t('requests.back')}
        </button>
      </div>
    )
  }

  const formTypeLabel: Record<string, string> = {
    add_drop: 'Add / Drop',
    change_major: 'Change of Major',
    incomplete_grade: 'Incomplete Grade Request',
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <button onClick={() => navigate(-1)} className="text-sm text-indigo-600 hover:underline mb-3 block">
          ← {t('requests.back')}
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">
            {formTypeLabel[req.form_type] ?? req.form_type} — #{req.id}
          </h1>
          <RequestStatusBadge status={req.status} />
        </div>
        <p className="mt-1 text-sm text-gray-500 capitalize">
          {req.semester} {req.academic_year}
        </p>
      </div>

      {/* Submitted fields */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">{t('requests.submitted_fields')}</h2>
        <DetailsGrid details={req.details} />
      </section>

      {/* Course entries (add_drop) */}
      {req.course_entries?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 px-5 py-4 border-b border-gray-100">
            {t('requests.course_entries')}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Action</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('forms.course_no')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('forms.course_title')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('forms.cr_hrs')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('forms.section')}</th>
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
          </div>
        </section>
      )}

      {/* Attachments */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">{t('requests.attachments')}</h2>
        {!req.attachments?.length ? (
          <p className="text-sm text-gray-400">{t('requests.no_attachments')}</p>
        ) : (
          <ul className="space-y-1">
            {req.attachments.map((a, i) => (
              <li key={i} className="text-sm text-gray-700 flex items-center gap-2">
                <svg className="h-4 w-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
                <span>{a.filename}</span>
                <span className="text-gray-400 text-xs">({Math.round(a.size / 1024)} KB)</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Approval timeline */}
      <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 px-5 py-4 border-b border-gray-100">
          {t('requests.approval_timeline')}
        </h2>
        <div className="p-5">
          <ApprovalTimeline approvals={req.approvals} />
        </div>
      </section>
    </div>
  )
}
