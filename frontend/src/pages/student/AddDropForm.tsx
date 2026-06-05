import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import CourseTable, { type CourseRow, emptyCourseRow } from '../../components/CourseTable'
import StudentInfoCard from '../../components/StudentInfoCard'
import type { Semester } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

export default function AddDropForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [semester, setSemester] = useState<Semester>('fall')
  const [academicYear, setAcademicYear] = useState('')
  const [isVisitor, setIsVisitor] = useState(false)
  const [currentCredits, setCurrentCredits] = useState('')
  const [dropRows, setDropRows] = useState<CourseRow[]>([emptyCourseRow()])
  const [addRows, setAddRows] = useState<CourseRow[]>([emptyCourseRow()])
  const [studentSignature, setStudentSignature] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // ── Credit computation ────────────────────────────────────────────────────

  const currentCr = parseInt(currentCredits) || 0
  const addedCr = addRows.reduce((s, r) => s + (parseInt(r.cr_hrs) || 0), 0)
  const droppedCr = dropRows.reduce((s, r) => s + (parseInt(r.cr_hrs) || 0), 0)
  const totalAfter = currentCr + addedCr - droppedCr

  const isSummer = semester === 'summer'
  const [creditMin, creditMax] = isSummer ? [3, 9] : [12, 18]
  const hasData = currentCredits !== '' && (addedCr > 0 || droppedCr > 0)
  const outsideRange = hasData && (totalAfter < creditMin || totalAfter > creditMax)

  // ── Validation ────────────────────────────────────────────────────────────

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!academicYear.trim()) errs.academic_year = 'Academic year is required'
    if (!currentCredits.trim() || isNaN(parseInt(currentCredits)) || parseInt(currentCredits) < 0)
      errs.current_credits = 'Enter a valid non-negative number'
    if (!studentSignature.trim()) errs.student_signature = "Student's signature is required"

    const filledDrop = dropRows.filter((r) => r.course_no.trim())
    const filledAdd = addRows.filter((r) => r.course_no.trim())
    if (filledDrop.length === 0 && filledAdd.length === 0)
      errs.course_entries = 'At least one course entry is required'

    dropRows.forEach((r, i) => {
      if (!r.course_no.trim()) return
      if (!r.cr_hrs || parseInt(r.cr_hrs) <= 0) errs[`drop_${i}_cr`] = 'Credit hours required'
    })
    addRows.forEach((r, i) => {
      if (!r.course_no.trim()) return
      if (!r.cr_hrs || parseInt(r.cr_hrs) <= 0) errs[`add_${i}_cr`] = 'Credit hours required'
    })

    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setError(null)
    setSubmitting(true)

    const toEntry = (r: CourseRow, action: 'add' | 'drop') => ({
      action,
      course_no: r.course_no.trim(),
      title: r.title.trim(),
      cr_hrs: parseInt(r.cr_hrs),
      section: r.section.trim() || null,
    })

    try {
      const result = await requestsApi.create({
        form_type: 'add_drop',
        semester,
        academic_year: academicYear.trim(),
        is_visitor: isVisitor,
        current_credits: parseInt(currentCredits),
        student_signature: studentSignature.trim(),
        course_entries: [
          ...dropRows.filter((r) => r.course_no.trim()).map((r) => toEntry(r, 'drop')),
          ...addRows.filter((r) => r.course_no.trim()).map((r) => toEntry(r, 'add')),
        ],
      })
      navigate(`/student/requests/${result.id}`)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <button type="button" onClick={() => navigate('/student/new')}
          className="text-sm text-indigo-600 hover:underline">
          ← {t('forms.back_to_select')}
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{t('forms.title_add_drop')}</h1>
      </div>

      <StudentInfoCard />

      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        {/* Semester + Academic Year */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.semester')} / {t('forms.academic_year')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl}>{t('forms.semester')}</label>
              <div className="flex gap-4 mt-1">
                {(['fall', 'spring', 'summer'] as Semester[]).map((s) => (
                  <label key={s} className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <input type="radio" name="semester" value={s} checked={semester === s}
                      onChange={() => setSemester(s)} className="accent-indigo-600" disabled={submitting} />
                    <span className="capitalize">{s}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={lbl} htmlFor="ay">{t('forms.academic_year')}</label>
              <input id="ay" className={`${inp} ${fieldErrors.academic_year ? 'border-red-400' : ''}`}
                value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}
                placeholder={t('forms.academic_year_placeholder')} disabled={submitting} />
              {fieldErrors.academic_year && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.academic_year}</p>
              )}
            </div>
          </div>
        </section>

        {/* Credits + Student type */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.current_credits')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="cur_cr">{t('forms.current_credits')}</label>
              <input id="cur_cr" type="number" min={0}
                className={`${inp} ${fieldErrors.current_credits ? 'border-red-400' : ''}`}
                value={currentCredits} onChange={(e) => setCurrentCredits(e.target.value)}
                placeholder="15" disabled={submitting} />
              {fieldErrors.current_credits && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.current_credits}</p>
              )}
            </div>
            <div>
              <label className={lbl}>{t('forms.student_type')}</label>
              <div className="flex gap-6 mt-2">
                <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <input type="radio" name="student_type" checked={!isVisitor}
                    onChange={() => setIsVisitor(false)} className="accent-indigo-600" disabled={submitting} />
                  {t('forms.regular')}
                </label>
                <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                  <input type="radio" name="student_type" checked={isVisitor}
                    onChange={() => setIsVisitor(true)} className="accent-indigo-600" disabled={submitting} />
                  {t('forms.visitor')}
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Drop table */}
        <section>
          <h2 className="text-sm font-semibold text-red-700 mb-3">{t('forms.courses_to_drop')}</h2>
          <CourseTable action="drop" rows={dropRows} onChange={setDropRows} disabled={submitting}
            crErrors={dropRows.map((_, i) => fieldErrors[`drop_${i}_cr`] ?? '')} />
        </section>

        {/* Add table */}
        <section>
          <h2 className="text-sm font-semibold text-green-700 mb-3">{t('forms.courses_to_add')}</h2>
          <CourseTable action="add" rows={addRows} onChange={setAddRows} disabled={submitting}
            showCatalogPicker
            crErrors={addRows.map((_, i) => fieldErrors[`add_${i}_cr`] ?? '')} />
        </section>

        {fieldErrors.course_entries && (
          <p className="text-sm text-red-600 -mt-4">{fieldErrors.course_entries}</p>
        )}

        {/* Credit summary */}
        <div className="rounded-xl bg-gray-50 border border-gray-200 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">{t('forms.total_credit_hours_after')}</span>
            <span className={`text-xl font-bold ${outsideRange ? 'text-red-600' : 'text-green-700'}`}>
              {totalAfter} cr.
            </span>
          </div>
          {outsideRange && (
            <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-1.5">
              ⚠ {t('forms.warning_credits')} ({creditMin}–{creditMax} cr.)
            </p>
          )}
        </div>

        {/* Student's Signature */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.student_signature')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="sig">{t('forms.student_signature')}</label>
              <input id="sig"
                className={`${inp} ${fieldErrors.student_signature ? 'border-red-400' : ''}`}
                value={studentSignature} onChange={(e) => setStudentSignature(e.target.value)}
                placeholder={t('forms.signature_placeholder')} disabled={submitting} />
              {fieldErrors.student_signature && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.student_signature}</p>
              )}
            </div>
            <div>
              <label className={lbl}>{t('forms.date')}</label>
              <p className="mt-1 text-sm text-gray-700 font-medium">{new Date().toLocaleDateString()}</p>
            </div>
          </div>
        </section>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={submitting}
            className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white
                       hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
            {submitting ? t('forms.submitting') : t('forms.submit')}
          </button>
          <button type="button" onClick={() => navigate('/student/new')} disabled={submitting}
            className="rounded-xl bg-white border border-gray-300 px-6 py-2.5 text-sm font-semibold
                       text-gray-700 hover:bg-gray-50 transition-colors">
            {t('forms.cancel')}
          </button>
        </div>
      </form>
    </div>
  )
}
