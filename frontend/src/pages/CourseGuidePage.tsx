import { Fragment, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coursesApi } from '../lib/courses'
import { extractApiError } from '../lib/errors'
import { useDebounce } from '../hooks/useDebounce'
import type { CourseOut } from '../types/course'

const PAGE_SIZE = 20

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400'

export default function CourseGuidePage() {
  const { t } = useTranslation()

  const [query, setQuery] = useState('')
  const [faculty, setFaculty] = useState('')
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const debouncedQuery = useDebounce(query)
  const debouncedFaculty = useDebounce(faculty)
  const debouncedDepartment = useDebounce(department)

  const [items, setItems] = useState<CourseOut[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Reset to page 1 whenever any filter changes
  useEffect(() => { setPage(1) }, [debouncedQuery, debouncedFaculty, debouncedDepartment])

  useEffect(() => {
    setLoading(true)
    setError(null)
    coursesApi
      .list({
        q: debouncedQuery || null,
        faculty: debouncedFaculty || null,
        department: debouncedDepartment || null,
        page,
        page_size: PAGE_SIZE,
      })
      .then((data) => {
        setItems(data.items)
        setTotal(data.total)
        setExpandedId(null) // collapse any expanded row on new results
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [debouncedQuery, debouncedFaculty, debouncedDepartment, page])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasFilters = query || faculty || department

  function clearFilters() {
    setQuery('')
    setFaculty('')
    setDepartment('')
  }

  return (
    <div className="max-w-5xl space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">{t('catalog.title')}</h1>

      {/* ── Search & filter bar ── */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm space-y-3">
        <input
          className={inp}
          placeholder={t('catalog.search_placeholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            className={inp}
            placeholder={t('catalog.filter_faculty')}
            value={faculty}
            onChange={(e) => setFaculty(e.target.value)}
          />
          <input
            className={inp}
            placeholder={t('catalog.filter_department')}
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
          />
        </div>
        {hasFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-indigo-600 hover:underline"
          >
            {t('catalog.clear_filters')}
          </button>
        )}
      </div>

      {/* ── Loading ── */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
        </div>
      )}

      {/* ── Error ── */}
      {!loading && error && (
        <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* ── Empty state ── */}
      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-gray-200 bg-white flex flex-col items-center justify-center py-20 text-gray-400">
          <svg className="h-10 w-10 mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
          </svg>
          <p className="text-sm">{t('catalog.no_results')}</p>
        </div>
      )}

      {/* ── Results table ── */}
      {!loading && !error && items.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          {/* Result count */}
          <div className="px-5 py-2.5 border-b border-gray-100 text-xs text-gray-500">
            {t('catalog.total_results', { count: total })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-32">
                    {t('catalog.col_course_no')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t('catalog.col_title')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-16">
                    {t('catalog.col_cr_hrs')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-40">
                    {t('catalog.col_faculty')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-40">
                    {t('catalog.col_department')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((c) => (
                  <Fragment key={c.id}>
                    {/* Main row — click to expand/collapse */}
                    <tr
                      onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                      className="hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                        {c.course_no}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">
                        <span className="flex items-center gap-1.5">
                          {c.title}
                          <svg
                            className={`h-3.5 w-3.5 text-gray-400 flex-shrink-0 transition-transform ${
                              expandedId === c.id ? 'rotate-180' : ''
                            }`}
                            fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m19 9-7 7-7-7" />
                          </svg>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{c.cr_hrs}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{c.faculty}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{c.department}</td>
                    </tr>

                    {/* Detail row */}
                    {expandedId === c.id && (
                      <tr className="bg-indigo-50/40">
                        <td colSpan={5} className="px-6 py-4">
                          <div className="space-y-3 text-sm max-w-3xl">
                            {c.description && (
                              <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                                  {t('catalog.description')}
                                </p>
                                <p className="text-gray-700 leading-relaxed">{c.description}</p>
                              </div>
                            )}
                            {c.prerequisites && (
                              <div>
                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                                  {t('catalog.prerequisites')}
                                </p>
                                <p className="text-gray-700 font-mono text-xs bg-white border border-gray-200 rounded px-3 py-2">
                                  {c.prerequisites}
                                </p>
                              </div>
                            )}
                            {!c.description && !c.prerequisites && (
                              <p className="text-gray-400 text-xs italic">{t('catalog.no_detail')}</p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                {t('catalog.page_of', { page, total: totalPages })}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  {t('catalog.prev')}
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  {t('catalog.next')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
