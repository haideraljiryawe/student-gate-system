import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import type { RequestSummaryOut } from '../../types/request'

const PENDING = new Set(['submitted', 'under_review'])

export default function InstructorDashboard() {
  const { t } = useTranslation()
  const [requests, setRequests] = useState<RequestSummaryOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    requestsApi
      .list()
      .then((list) => setRequests(list.filter((r) => PENDING.has(r.status))))
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('instructor.queue_title')}</h1>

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
            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125" />
          </svg>
          <p className="text-sm">{t('instructor.no_queue')}</p>
        </div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-12">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Course / Period</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">#{req.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">Incomplete Grade Request</p>
                    <p className="text-xs text-gray-500 capitalize">{req.semester} {req.academic_year}</p>
                  </td>
                  <td className="px-4 py-3"><RequestStatusBadge status={req.status} /></td>
                  <td className="px-4 py-3">
                    <Link to={`/instructor/${req.id}`} className="text-indigo-600 hover:text-indigo-800 font-medium text-xs transition-colors">
                      {t('instructor.view')}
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
