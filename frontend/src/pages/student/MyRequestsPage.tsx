import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import type { RequestSummaryOut } from '../../types/request'

function formTypeLabel(ft: string): string {
  const map: Record<string, string> = {
    add_drop: 'Add / Drop',
    change_major: 'Change of Major',
    incomplete_grade: 'Incomplete Grade',
  }
  return map[ft] ?? ft
}

export default function MyRequestsPage() {
  const { t } = useTranslation()
  const [requests, setRequests] = useState<RequestSummaryOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    requestsApi
      .list()
      .then(setRequests)
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('requests.title')}</h1>
        <Link
          to="/student/new"
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
        >
          + {t('requests.new_request')}
        </Link>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20">
          <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="h-10 w-10 mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
          </svg>
          <p className="text-sm">{t('requests.no_requests')}</p>
        </div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-12">
                  {t('requests.col_id')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('requests.col_form')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('requests.col_period')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('requests.col_status')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-20">
                  {t('requests.col_actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requests.map((req) => (
                <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-gray-500">#{req.id}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {formTypeLabel(req.form_type)}
                  </td>
                  <td className="px-4 py-3 text-gray-600 capitalize">
                    {req.semester} {req.academic_year}
                  </td>
                  <td className="px-4 py-3">
                    <RequestStatusBadge status={req.status} />
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/student/requests/${req.id}`}
                      className="text-indigo-600 hover:underline font-medium text-xs"
                    >
                      {t('requests.view')}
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
