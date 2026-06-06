import { type FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import type { RequestHistoryOut } from '../../types/request'

const FORM_TYPE_LABEL: Record<string, string> = {
  add_drop: 'Add / Drop',
  change_major: 'Change of Major',
  incomplete_grade: 'Incomplete Grade',
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function HistoryPage() {
  const { t } = useTranslation()
  const [univId, setUnivId] = useState('')
  const [results, setResults] = useState<RequestHistoryOut[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSearch(e: FormEvent) {
    e.preventDefault()
    const q = univId.trim()
    if (!q) return
    setLoading(true)
    setError(null)
    setResults(null)
    try {
      const data = await requestsApi.history(q)
      setResults(data)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('history.title')}</h1>

      {/* Search form */}
      <form onSubmit={handleSearch} className="flex gap-3 mb-8">
        <input
          type="text"
          value={univId}
          onChange={(e) => setUnivId(e.target.value)}
          placeholder={t('history.search_placeholder')}
          aria-label={t('history.search_label')}
          className="flex-1 max-w-xs rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none
                     focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !univId.trim()}
          className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white
                     hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? t('history.searching') : t('history.search_button')}
        </button>
      </form>

      {/* Error */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 mb-4">
          {error}
        </div>
      )}

      {/* Loading spinner */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      )}

      {/* No results */}
      {!loading && results !== null && results.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white flex flex-col
                        items-center justify-center py-16 text-gray-400">
          <svg className="h-10 w-10 mb-3 opacity-40" fill="none" viewBox="0 0 24 24"
               stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round"
              d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <p className="text-sm">{t('history.no_results')}</p>
        </div>
      )}

      {/* Results table */}
      {!loading && results !== null && results.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-700">{t('history.results_for')}</span>
            <span className="font-mono text-sm font-bold text-indigo-700">{univId.trim()}</span>
            <span className="ms-auto text-xs text-gray-400">
              {t('history.result_count', { count: results.length })}
            </span>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-10">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('history.col_form')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('history.col_status')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('history.col_submitted')}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  {t('history.col_recorded')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {results.map((r) => (
                <tr
                  key={r.id}
                  className={`hover:bg-gray-50 transition-colors ${r.is_recorded ? 'bg-green-50/40' : ''}`}
                >
                  <td className="px-4 py-3 text-gray-400 text-xs">#{r.id}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">
                      {FORM_TYPE_LABEL[r.form_type] ?? r.form_type}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">
                      {r.semester} {r.academic_year}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <RequestStatusBadge status={r.status} />
                      {r.is_recorded && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-700">
                          <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" clipRule="evenodd"
                              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" />
                          </svg>
                          {t('history.recorded_badge')}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 text-xs">{fmtDate(r.submitted_at)}</td>
                  <td className="px-4 py-3 text-gray-600 text-xs">
                    {r.is_recorded
                      ? <span className="text-green-700 font-medium">{fmtDate(r.recorded_at)}</span>
                      : <span className="text-gray-400">{t('history.not_recorded')}</span>
                    }
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/registrar/${r.id}`}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-800 transition-colors"
                    >
                      {t('history.view')}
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
