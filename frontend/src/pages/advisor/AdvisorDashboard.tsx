import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import type { RequestSummaryOut } from '../../types/request'

const REVIEWABLE = new Set(['submitted', 'under_review'])

const FORM_TYPE_LABEL: Record<string, string> = {
  add_drop: 'Add / Drop',
  change_major: 'Change of Major',
  incomplete_grade: 'Incomplete Grade',
}

export default function AdvisorDashboard() {
  const { t } = useTranslation()
  const [requests, setRequests] = useState<RequestSummaryOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    requestsApi
      .list()
      .then((list) => setRequests(list.filter((r) => REVIEWABLE.has(r.status))))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('advisor.queue_title')}</h1>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="h-10 w-10 mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9 2 2 4-4" />
          </svg>
          <p className="text-sm">{t('advisor.no_queue')}</p>
        </div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-12">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Form</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Period</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">#{req.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{FORM_TYPE_LABEL[req.form_type] ?? req.form_type}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{req.semester} {req.academic_year}</td>
                  <td className="px-4 py-3"><RequestStatusBadge status={req.status} /></td>
                  <td className="px-4 py-3">
                    <Link to={`/advisor/${req.id}`} className="text-indigo-600 hover:text-indigo-800 font-medium text-xs transition-colors">
                      {t('advisor.view')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
