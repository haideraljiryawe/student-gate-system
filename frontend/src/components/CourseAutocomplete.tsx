import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { coursesApi } from '../lib/courses'
import { extractApiError } from '../lib/errors'
import { useDebounce } from '../hooks/useDebounce'
import type { CourseOut } from '../types/course'

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  /** Controlled value of this field. */
  value: string
  /** Called on every keystroke (free text). */
  onChange: (v: string) => void
  /** Called when a result is selected from the dropdown. */
  onSelect: (course: CourseOut) => void
  /**
   * Called when the user clicks the clear (×) button on a locked row.
   * The parent should reset all linked fields and set locked=false.
   */
  onClear: () => void
  /**
   * When true the value is shown as read-only text with a clear button.
   * Set this to true on ALL linked fields once any one of them triggers onSelect.
   */
  locked?: boolean
  placeholder?: string
  disabled?: boolean
  /**
   * Full Tailwind class string applied to the <input> (and mirrored on the
   * locked display).  Defaults to form-style sizing/border.
   */
  inputClassName?: string
}

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_INP =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 ' +
  'disabled:opacity-50 disabled:bg-gray-50'

const MIN_LEN = 2
const MAX_RESULTS = 8

// ── Component ─────────────────────────────────────────────────────────────────

export default function CourseAutocomplete({
  value,
  onChange,
  onSelect,
  onClear,
  locked,
  placeholder,
  disabled,
  inputClassName,
}: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)

  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<CourseOut[]>([])
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [dropStyle, setDropStyle] = useState<React.CSSProperties>({})

  const debouncedValue = useDebounce(value, 300)

  // ── Fetch on debounced value change ────────────────────────────────────────

  useEffect(() => {
    if (!open || debouncedValue.length < MIN_LEN) {
      setItems([])
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setFetchError(null)
    coursesApi
      .list({ q: debouncedValue, page: 1, page_size: MAX_RESULTS })
      .then((d) => { if (!cancelled) setItems(d.items) })
      .catch((err) => { if (!cancelled) setFetchError(extractApiError(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [debouncedValue, open])

  // ── Dropdown positioning (portal-based to escape overflow:hidden) ──────────

  function openDrop() {
    if (!inputRef.current) return
    const r = inputRef.current.getBoundingClientRect()
    setDropStyle({
      position: 'fixed',
      top: r.bottom + 2,
      left: r.left,
      width: Math.max(r.width, 280),
      zIndex: 9999,
    })
    setOpen(true)
  }

  // ── Input handlers ─────────────────────────────────────────────────────────

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value
    onChange(v)
    if (v.length >= MIN_LEN) openDrop()
    else setOpen(false)
  }

  function handleFocus() {
    if (value.length >= MIN_LEN) openDrop()
  }

  // Delay close so a click on a dropdown item fires before blur hides the list.
  function handleBlur() {
    setTimeout(() => setOpen(false), 160)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  function pick(course: CourseOut) {
    onSelect(course)
    setOpen(false)
    setItems([])
  }

  // ── Styling ────────────────────────────────────────────────────────────────

  const inpCls = inputClassName ?? DEFAULT_INP

  // ── Locked display ─────────────────────────────────────────────────────────

  if (locked) {
    return (
      <div className="relative min-w-0">
        <span className={`${inpCls} block bg-gray-50 pr-7 truncate pointer-events-none`}>
          {value}
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={onClear}
            title={t('autocomplete.clear')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-gray-200 text-[11px] font-bold text-gray-500 leading-none hover:bg-red-100 hover:text-red-600 transition-colors"
          >
            ×
          </button>
        )}
      </div>
    )
  }

  // ── Editable input + dropdown ──────────────────────────────────────────────

  const showDrop = open && value.length >= MIN_LEN

  return (
    <>
      <input
        ref={inputRef}
        className={inpCls}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
      />

      {showDrop &&
        createPortal(
          <div
            style={dropStyle}
            className="bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
            // Prevent mousedown from blurring the input before click fires
            onMouseDown={(e) => e.preventDefault()}
          >
            {/* Loading */}
            {loading && (
              <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-gray-500">
                <span className="h-3 w-3 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin flex-shrink-0" />
                {t('autocomplete.loading')}
              </div>
            )}

            {/* Fetch error */}
            {!loading && fetchError && (
              <p className="px-3 py-2.5 text-xs text-red-500">{fetchError}</p>
            )}

            {/* Results */}
            {!loading && !fetchError && items.length > 0 && (
              <ul className="max-h-52 overflow-y-auto divide-y divide-gray-50">
                {items.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(c)}
                      className="w-full text-left px-3 py-2.5 hover:bg-indigo-50 transition-colors"
                    >
                      <span className="flex items-baseline gap-1.5 min-w-0">
                        <span className="font-mono text-xs font-semibold text-indigo-700 flex-shrink-0">
                          {c.course_no}
                        </span>
                        <span className="text-sm text-gray-800 flex-1 truncate">{c.title}</span>
                        <span className="text-xs text-gray-400 flex-shrink-0">{c.cr_hrs} cr.</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* No results */}
            {!loading && !fetchError && items.length === 0 && (
              <p className="px-3 py-2.5 text-xs text-gray-400">{t('autocomplete.no_results')}</p>
            )}

            {/* Enter manually footer — always visible so user knows free typing is allowed */}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-3 py-2 text-xs text-indigo-500 hover:bg-gray-50 border-t border-gray-100 transition-colors"
            >
              ↩ {t('autocomplete.enter_manually')}
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
