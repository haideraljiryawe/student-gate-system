import { type ChangeEvent, type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import CourseAutocomplete from '../../components/CourseAutocomplete'
import StudentInfoCard from '../../components/StudentInfoCard'
import type { AttachmentIn, Semester } from '../../types/request'
import type { CourseOut } from '../../types/course'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

export default function IncompleteGradeForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const [semester, setSemester] = useState<Semester>('fall')
  const [academicYear, setAcademicYear] = useState('')
  const [courseNo, setCourseNo] = useState('')
  const [courseTitle, setCourseTitle] = useState('')
  const [catalogSelected, setCatalogSelected] = useState(false)
  const [section, setSection] = useState('')
  const [reason, setReason] = useState('')
  const [midterm, setMidterm] = useState('')
  const [participation, setParticipation] = useState('')
  const [project, setProject] = useState('')
  const [makeupDatetime, setMakeupDatetime] = useState('')
  const [attachments, setAttachments] = useState<AttachmentIn[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // ── Catalog helpers ────────────────────────────────────────────────────────

  function handleCatalogPick(course: CourseOut) {
    setCourseNo(course.course_no)
    setCourseTitle(course.title)
    setCatalogSelected(true)
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.course_no
      delete next.course_title
      return next
    })
  }

  function handleCatalogClear() {
    setCourseNo('')
    setCourseTitle('')
    setCatalogSelected(false)
  }

  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    // NOTE: no upload endpoint exists yet — we send file metadata only.
    // The `path` field is set to the filename as a placeholder.
    setAttachments(
      files.map((f) => ({
        filename: f.name,
        path: f.name,
        content_type: f.type || 'application/octet-stream',
        size: f.size,
      })),
    )
  }

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!academicYear.trim()) errs.academic_year = 'Academic year is required'
    if (!courseNo.trim()) errs.course_no = 'Course number is required'
    if (!courseTitle.trim()) errs.course_title = 'Course title is required'
    if (!reason.trim()) errs.reason = 'Reason is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validate()) return
    setError(null)
    setSubmitting(true)
    try {
      const result = await requestsApi.create({
        form_type: 'incomplete_grade',
        semester,
        academic_year: academicYear.trim(),
        course_no: courseNo.trim(),
        course_title: courseTitle.trim(),
        section: section.trim() || null,
        reason: reason.trim(),
        midterm: midterm.trim() || null,
        participation: participation.trim() || null,
        project: project.trim() || null,
        makeup_exam_datetime: makeupDatetime || null,
        attachments: attachments.length > 0 ? attachments : undefined,
      })
      navigate(`/student/requests/${result.id}`)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const fe = (key: string) =>
    fieldErrors[key] ? <p className="mt-1 text-xs text-red-600">{fieldErrors[key]}</p> : null

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button type="button" onClick={() => navigate('/student/new')}
          className="text-sm text-indigo-600 hover:underline">
          ← {t('forms.back_to_select')}
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{t('forms.title_incomplete_grade')}</h1>
      </div>

      <StudentInfoCard />

      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        {/* Semester / year */}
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
              {fe('academic_year')}
            </div>
          </div>
        </section>

        {/* Course info */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.course_no')} / {t('forms.course_title')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* course_no — autocomplete */}
            <div>
              <label className={lbl} htmlFor="cno">{t('forms.course_no')}</label>
              <CourseAutocomplete
                value={courseNo}
                onChange={(v) => { setCourseNo(v); setCatalogSelected(false) }}
                onSelect={handleCatalogPick}
                onClear={handleCatalogClear}
                locked={catalogSelected}
                placeholder={t('autocomplete.placeholder_course_no')}
                disabled={submitting}
                inputClassName={`${inp} ${fieldErrors.course_no ? 'border-red-400' : ''}`}
              />
              {fe('course_no')}
            </div>

            {/* course_title — locked when catalog selected, otherwise autocomplete */}
            <div className="sm:col-span-2">
              <label className={lbl} htmlFor="ct">{t('forms.course_title')}</label>
              <CourseAutocomplete
                value={courseTitle}
                onChange={(v) => { setCourseTitle(v); setCatalogSelected(false) }}
                onSelect={handleCatalogPick}
                onClear={handleCatalogClear}
                locked={catalogSelected}
                placeholder={t('autocomplete.placeholder_course_title')}
                disabled={submitting}
                inputClassName={`${inp} ${fieldErrors.course_title ? 'border-red-400' : ''}`}
              />
              {fe('course_title')}
            </div>

            {/* section — always freely editable */}
            <div>
              <label className={lbl} htmlFor="sec">{t('forms.section')}</label>
              <input id="sec" className={inp} value={section}
                onChange={(e) => setSection(e.target.value)} placeholder="01" disabled={submitting} />
            </div>
          </div>
        </section>

        {/* Reason */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.reason')}
          </h2>
          <div>
            <label className={lbl} htmlFor="reason">{t('forms.reason')}</label>
            <textarea
              id="reason"
              rows={4}
              className={`${inp} resize-y ${fieldErrors.reason ? 'border-red-400' : ''}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('forms.reason_placeholder')}
              disabled={submitting}
            />
            {fe('reason')}
          </div>
        </section>

        {/* Marks */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.marks')}
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={lbl} htmlFor="mid">{t('forms.midterm')}</label>
              <input id="mid" type="number" step="0.01" min="0" className={inp}
                value={midterm} onChange={(e) => setMidterm(e.target.value)} placeholder="25" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="par">{t('forms.participation')}</label>
              <input id="par" type="number" step="0.01" min="0" className={inp}
                value={participation} onChange={(e) => setParticipation(e.target.value)} placeholder="10" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="proj">{t('forms.project')}</label>
              <input id="proj" type="number" step="0.01" min="0" className={inp}
                value={project} onChange={(e) => setProject(e.target.value)} placeholder="15" disabled={submitting} />
            </div>
          </div>
        </section>

        {/* Makeup exam + attachments */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.makeup_exam')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="mud">{t('forms.makeup_exam')}</label>
              <input id="mud" type="datetime-local" className={inp}
                value={makeupDatetime} onChange={(e) => setMakeupDatetime(e.target.value)} disabled={submitting} />
            </div>
            <div>
              <label className={lbl}>{t('forms.attachments')}</label>
              <p className="text-xs text-gray-400 mb-1">{t('forms.attachments_hint')}</p>
              <input type="file" multiple className="text-sm text-gray-600 file:mr-3 file:rounded-lg
                file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold
                file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50"
                onChange={handleFiles} disabled={submitting} />
              {attachments.length > 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  {t('forms.files_selected', { count: attachments.length })}
                </p>
              )}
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
            className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors">
            {submitting ? t('forms.submitting') : t('forms.submit')}
          </button>
          <button type="button" onClick={() => navigate('/student/new')} disabled={submitting}
            className="rounded-xl bg-white border border-gray-300 px-6 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
            {t('forms.cancel')}
          </button>
        </div>
      </form>
    </div>
  )
}
