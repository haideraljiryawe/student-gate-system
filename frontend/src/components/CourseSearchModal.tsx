import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coursesApi } from '../lib/courses'
import { extractApiError } from '../lib/errors'
import { useDebounce } from '../hooks/useDebounce'
import type { CourseOut } from '../types/course'

interface Props {
  onSelect: (course: CourseOut) => void
  onClose: () => void
}

const PAGE_SIZE = 10

export default function CourseSearchModal({ onSelect, onClose }: Props) {
  const { t } = useTranslation()
  const searchRef = useRef<HTMLInputElement>(null)

  const [query, setQuery] = useState('')
  const [faculty, setFaculty] = useState('')
  const [department, setDepartment] = useState('')
  const [page, setPage] = useState(1)

  const debouncedQuery = useDebounce(query)
  const debouncedFaculty = useDebounce(faculty)
  const debouncedDepartment = useDebounce(department)

  const [items, setItems] = useState<CourseOut[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset to page 1 when any filter changes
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
      })
      .catch((err) => setError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [debouncedQuery, debouncedFaculty, debouncedDepartment, page])

  // Auto-focus search input on mount
  useEffect(() => { searchRef.current?.focus() }, [])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const inp =
    'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
    'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Card */}
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
          <h2 className="text-base font-semibold text-gray-900">{t('catalog.modal_title')}</h2>
          <button
            onClick={onClose}
            className="h-7 w-7 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors text-lg leading-none"
          >
            ×
          </button>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-gray-100 space-y-2 flex-shrink-0">
          <input
            ref={searchRef}
            className={inp}
            placeholder={t('catalog.search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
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
        </div>

        {/* Results — scrollable */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {loading && (
            <div className="flex items-center justify-center py-12">
              <span className="animate-spin h-6 w-6 rounded-full border-4 border-indigo-600 border-t-transparent" />
            </div>
          )}
          {!loading && error && (
            <p className="px-5 py-6 text-sm text-red-600">{error}</p>
          )}
          {!loading && !error && items.length === 0 && (
            <p className="px-5 py-10 text-center text-sm text-gray-400">{t('catalog.no_results')}</p>
          )}
          {!loading && !error && items.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-28">
                    {t('catalog.col_course_no')}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t('catalog.col_title')}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide w-16">
                    {t('catalog.col_cr_hrs')}
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t('catalog.col_faculty')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => onSelect(c)}
                    className="hover:bg-indigo-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-indigo-700">{c.course_no}</td>
                    <td className="px-4 py-2.5 text-gray-900">{c.title}</td>
                    <td className="px-4 py-2.5 text-gray-600">{c.cr_hrs}</td>
                    <td className="px-4 py-2.5 text-xs text-gray-500">{c.faculty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 flex-shrink-0">
            <span className="text-xs text-gray-500">{t('catalog.page_of', { page, total: totalPages })}</span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 rounded border border-gray-200 text-xs hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                {t('catalog.prev')}
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 rounded border border-gray-200 text-xs hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                {t('catalog.next')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
