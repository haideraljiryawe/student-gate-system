import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import CourseAutocomplete from './CourseAutocomplete'
import CourseSearchModal from './CourseSearchModal'
import type { CourseOut } from '../types/course'

// ── Types exported for use in form pages ─────────────────────────────────────

export interface CourseRow {
  course_no: string
  title: string
  cr_hrs: string // string while editing; parsed to int on submit
  section: string
  /** When true, course_no + title were filled from the catalog. */
  fromCatalog?: boolean
}

export const emptyCourseRow = (): CourseRow => ({
  course_no: '',
  title: '',
  cr_hrs: '',
  section: '',
})

// ── Styles ────────────────────────────────────────────────────────────────────

/** Tailwind class string for table-cell inputs — passed to CourseAutocomplete. */
export const TABLE_INP =
  'w-full rounded border border-gray-200 px-2 py-1 text-sm outline-none ' +
  'focus:border-indigo-400 focus:ring-1 focus:ring-indigo-300 disabled:opacity-50 disabled:bg-gray-50'

// ── Component ─────────────────────────────────────────────────────────────────

interface CourseTableProps {
  action: 'add' | 'drop'
  rows: CourseRow[]
  onChange: (rows: CourseRow[]) => void
  disabled?: boolean
  /**
   * When true (add table only), shows an "Add from Catalog" browse button
   * in addition to the per-row inline autocomplete.
   */
  showCatalogPicker?: boolean
  /**
   * Per-row credit-hour error messages. Index matches the rows array.
   * A non-empty string is shown inline beneath the cr_hrs cell.
   */
  crErrors?: string[]
}

export default function CourseTable({
  action,
  rows,
  onChange,
  disabled,
  showCatalogPicker,
  crErrors,
}: CourseTableProps) {
  const { t } = useTranslation()
  const [pickerOpen, setPickerOpen] = useState(false)

  const accentBorder = action === 'drop' ? 'border-red-200' : 'border-green-200'
  const accentHead = action === 'drop' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'

  // ── Row helpers ────────────────────────────────────────────────────────────

  function update(idx: number, field: keyof CourseRow, value: string) {
    onChange(rows.map((r, i) => (i === idx ? { ...r, [field]: value } : r)))
  }

  /** Called when the inline autocomplete (or modal) picks a catalog course. */
  function handleCatalogPick(idx: number, course: CourseOut) {
    onChange(
      rows.map((r, i) =>
        i === idx
          ? {
              ...r,
              course_no: course.course_no,
              title: course.title,
              // Leave cr_hrs editable with a hint if the catalog has 0 / missing value
              cr_hrs: course.cr_hrs > 0 ? String(course.cr_hrs) : '',
              fromCatalog: true,
            }
          : r,
      ),
    )
  }

  /** Called when the user clears a catalog-locked row via the × button. */
  function handleCatalogClear(idx: number) {
    onChange(
      rows.map((r, i) =>
        i === idx
          ? { ...r, course_no: '', title: '', cr_hrs: '', fromCatalog: false }
          : r,
      ),
    )
  }

  /** Called by the "Add from Catalog" modal. */
  function handleModalSelect(course: CourseOut) {
    onChange([
      ...rows,
      {
        course_no: course.course_no,
        title: course.title,
        cr_hrs: course.cr_hrs > 0 ? String(course.cr_hrs) : '',
        section: '',
        fromCatalog: true,
      },
    ])
    setPickerOpen(false)
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div>
      <div className={`rounded-lg border overflow-x-auto ${accentBorder}`}>
        <table className="w-full text-sm min-w-[520px]">
          <thead>
            <tr className={accentHead}>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide w-32">
                {t('forms.course_no')}
              </th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">
                {t('forms.course_title')}
              </th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide w-20">
                {t('forms.cr_hrs')}
              </th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide w-24">
                {t('forms.section')}
              </th>
              <th className="px-3 py-2 w-14" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row, idx) => {
              // cr_hrs is locked when catalog provided a valid positive value
              const crLocked = !!row.fromCatalog && parseInt(row.cr_hrs) > 0
              // Show hint when catalog selected but cr_hrs is empty (not yet in catalog)
              const crHint = !!row.fromCatalog && !crLocked
              const crError = crErrors?.[idx]

              return (
                <tr key={idx} className="bg-white">
                  {/* ── course_no — autocomplete, locked when fromCatalog ── */}
                  <td className="px-2 py-1.5">
                    <CourseAutocomplete
                      value={row.course_no}
                      onChange={(v) => update(idx, 'course_no', v)}
                      onSelect={(c) => handleCatalogPick(idx, c)}
                      onClear={() => handleCatalogClear(idx)}
                      locked={row.fromCatalog}
                      placeholder={t('autocomplete.placeholder_course_no')}
                      disabled={disabled}
                      inputClassName={TABLE_INP}
                    />
                  </td>

                  {/* ── title — locked text when fromCatalog, else plain input ── */}
                  <td className="px-2 py-1.5">
                    {row.fromCatalog ? (
                      <span className="flex items-center gap-1.5 text-sm text-gray-800">
                        <span className="truncate">{row.title}</span>
                        <span className="inline-flex rounded-full bg-indigo-100 text-indigo-700 px-1.5 py-0.5 text-[10px] font-semibold flex-shrink-0">
                          {t('catalog.from_catalog_badge')}
                        </span>
                      </span>
                    ) : (
                      <input
                        className={TABLE_INP}
                        value={row.title}
                        placeholder={t('forms.course_title')}
                        onChange={(e) => update(idx, 'title', e.target.value)}
                        disabled={disabled}
                      />
                    )}
                  </td>

                  {/* ── cr_hrs — locked / editable-with-hint / normal ── */}
                  <td className="px-2 py-1.5">
                    {crLocked ? (
                      <span className="block px-2 py-1 rounded bg-gray-50 text-sm text-gray-700 text-center border border-gray-100">
                        {row.cr_hrs}
                      </span>
                    ) : (
                      <>
                        <input
                          className={`${TABLE_INP} ${crError ? 'border-red-400' : ''}`}
                          type="number"
                          min={1}
                          max={6}
                          value={row.cr_hrs}
                          placeholder="3"
                          onChange={(e) => update(idx, 'cr_hrs', e.target.value)}
                          disabled={disabled}
                        />
                        {crHint && !crError && (
                          <p className="mt-0.5 text-[10px] text-amber-600 leading-tight">
                            {t('autocomplete.hint_cr_hrs')}
                          </p>
                        )}
                        {crError && (
                          <p className="mt-0.5 text-[10px] text-red-600 leading-tight">{crError}</p>
                        )}
                      </>
                    )}
                  </td>

                  {/* ── section — always editable ── */}
                  <td className="px-2 py-1.5">
                    <input
                      className={TABLE_INP}
                      value={row.section}
                      placeholder="01"
                      onChange={(e) => update(idx, 'section', e.target.value)}
                      disabled={disabled}
                    />
                  </td>

                  {/* ── remove ── */}
                  <td className="px-2 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => onChange(rows.filter((_, i) => i !== idx))}
                      disabled={disabled}
                      className="text-xs text-red-400 hover:text-red-600 disabled:opacity-30"
                    >
                      {t('forms.remove')}
                    </button>
                  </td>
                </tr>
              )
            })}

            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-4 text-center text-xs text-gray-400">
                  {t('forms.no_rows')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Row-add buttons ── */}
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => onChange([...rows, emptyCourseRow()])}
          disabled={disabled}
          className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
        >
          + {t('forms.add_row')}
        </button>

        {showCatalogPicker && (
          <>
            <span className="text-gray-300 text-xs">|</span>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              disabled={disabled}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50 flex items-center gap-1"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
              {t('catalog.pick_from_catalog')}
            </button>
          </>
        )}
      </div>

      {/* Catalog browse modal */}
      {pickerOpen && (
        <CourseSearchModal
          onSelect={handleModalSelect}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  )
}
