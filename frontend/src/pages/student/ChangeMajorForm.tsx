import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import StudentInfoCard from '../../components/StudentInfoCard'
import type { Faculty, Semester } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

const FACULTIES: Faculty[] = ['IT', 'Engineering']

function matchFaculty(raw: string | undefined): Faculty | '' {
  if (raw === 'IT' || raw === 'Engineering') return raw
  return ''
}

export default function ChangeMajorForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [semester, setSemester] = useState<Semester>('fall')
  const [academicYear, setAcademicYear] = useState('')
  const [fromFaculty, setFromFaculty] = useState<Faculty | ''>(matchFaculty(user?.student?.faculty))
  const [fromMajor, setFromMajor] = useState(user?.student?.major ?? '')
  const [toFaculty, setToFaculty] = useState<Faculty | ''>('')
  const [toMajor, setToMajor] = useState('')
  const [studentSignature, setStudentSignature] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!academicYear.trim()) errs.academic_year = 'Academic year is required'
    if (!fromFaculty) errs.from_faculty = 'Current faculty is required'
    if (!fromMajor.trim()) errs.from_major = 'Current major is required'
    if (!toFaculty) errs.to_faculty = 'Requested faculty is required'
    if (!toMajor.trim()) errs.to_major = 'Requested major is required'
    if (!studentSignature.trim()) errs.student_signature = "Student's signature is required"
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
        form_type: 'change_major',
        semester,
        academic_year: academicYear.trim(),
        from_faculty: fromFaculty as Faculty,
        from_major: fromMajor.trim(),
        to_faculty: toFaculty as Faculty,
        to_major: toMajor.trim(),
        student_signature: studentSignature.trim(),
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
        <button type="button" onClick={() => navigate('/student/new')} className="text-sm text-indigo-600 hover:underline">
          ← {t('forms.back_to_select')}
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{t('forms.title_change_major')}</h1>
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

        {/* From */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.from_faculty')} / {t('forms.from_major')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="ff">{t('forms.from_faculty')}</label>
              <select id="ff"
                className={`${inp} ${fieldErrors.from_faculty ? 'border-red-400' : ''}`}
                value={fromFaculty} onChange={(e) => setFromFaculty(e.target.value as Faculty | '')}
                disabled={submitting}>
                <option value="">{t('forms.select_faculty')}</option>
                {FACULTIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              {fe('from_faculty')}
            </div>
            <div>
              <label className={lbl} htmlFor="fm">{t('forms.from_major')}</label>
              <input id="fm" className={`${inp} ${fieldErrors.from_major ? 'border-red-400' : ''}`}
                value={fromMajor} onChange={(e) => setFromMajor(e.target.value)} disabled={submitting} />
              {fe('from_major')}
            </div>
          </div>
        </section>

        {/* To */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.to_faculty')} / {t('forms.to_major')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="tf">{t('forms.to_faculty')}</label>
              <select id="tf"
                className={`${inp} ${fieldErrors.to_faculty ? 'border-red-400' : ''}`}
                value={toFaculty} onChange={(e) => setToFaculty(e.target.value as Faculty | '')}
                disabled={submitting}>
                <option value="">{t('forms.select_faculty')}</option>
                {FACULTIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              {fe('to_faculty')}
            </div>
            <div>
              <label className={lbl} htmlFor="tm">{t('forms.to_major')}</label>
              <input id="tm" className={`${inp} ${fieldErrors.to_major ? 'border-red-400' : ''}`}
                value={toMajor} onChange={(e) => setToMajor(e.target.value)} disabled={submitting} />
              {fe('to_major')}
            </div>
          </div>
        </section>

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
              {fe('student_signature')}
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
