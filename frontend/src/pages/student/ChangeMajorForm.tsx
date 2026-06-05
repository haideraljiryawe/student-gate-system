import { type FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../context/AuthContext'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import StudentInfoCard from '../../components/StudentInfoCard'
import type { Semester } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

export default function ChangeMajorForm() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()

  // Pre-fill from profile
  const [semester, setSemester] = useState<Semester>('fall')
  const [academicYear, setAcademicYear] = useState('')
  const [fromFaculty, setFromFaculty] = useState(user?.student?.faculty ?? '')
  const [fromMajor, setFromMajor] = useState(user?.student?.major ?? '')
  const [toFaculty, setToFaculty] = useState('')
  const [toMajor, setToMajor] = useState('')
  const [cumulativeAvg, setCumulativeAvg] = useState('')
  const [highSchoolAvg, setHighSchoolAvg] = useState('')
  const [highSchoolStream, setHighSchoolStream] = useState('')
  const [yearObtained, setYearObtained] = useState('')
  const [totalPassedCredits, setTotalPassedCredits] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!academicYear.trim()) errs.academic_year = 'Academic year is required'
    if (!fromFaculty.trim()) errs.from_faculty = 'Current faculty is required'
    if (!fromMajor.trim()) errs.from_major = 'Current major is required'
    if (!toFaculty.trim()) errs.to_faculty = 'Requested faculty is required'
    if (!toMajor.trim()) errs.to_major = 'Requested major is required'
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
        from_faculty: fromFaculty.trim(),
        from_major: fromMajor.trim(),
        to_faculty: toFaculty.trim(),
        to_major: toMajor.trim(),
        cumulative_avg: cumulativeAvg.trim() || null,
        high_school_avg: highSchoolAvg.trim() || null,
        high_school_stream: highSchoolStream.trim() || null,
        year_obtained: yearObtained ? parseInt(yearObtained) : null,
        total_passed_credits: totalPassedCredits ? parseInt(totalPassedCredits) : null,
      })
      navigate(`/student/requests/${result.id}`)
    } catch (err) {
      setError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const fe = (key: string) =>
    fieldErrors[key] ? (
      <p className="mt-1 text-xs text-red-600">{fieldErrors[key]}</p>
    ) : null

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
              <input id="ff" className={`${inp} ${fieldErrors.from_faculty ? 'border-red-400' : ''}`}
                value={fromFaculty} onChange={(e) => setFromFaculty(e.target.value)} disabled={submitting} />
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
              <input id="tf" className={`${inp} ${fieldErrors.to_faculty ? 'border-red-400' : ''}`}
                value={toFaculty} onChange={(e) => setToFaculty(e.target.value)} disabled={submitting} />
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

        {/* Academic info (optional) */}
        <section>
          <h2 className="text-sm font-semibold text-gray-700 mb-4 pb-1 border-b border-gray-100">
            {t('forms.academic_info')}
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={lbl} htmlFor="ca">{t('forms.cumulative_avg')}</label>
              <input id="ca" className={inp} value={cumulativeAvg}
                onChange={(e) => setCumulativeAvg(e.target.value)} placeholder="3.50" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="hsa">{t('forms.high_school_avg')}</label>
              <input id="hsa" className={inp} value={highSchoolAvg}
                onChange={(e) => setHighSchoolAvg(e.target.value)} placeholder="90.0" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="hss">{t('forms.high_school_stream')}</label>
              <input id="hss" className={inp} value={highSchoolStream}
                onChange={(e) => setHighSchoolStream(e.target.value)} placeholder="Science" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="yo">{t('forms.year_obtained')}</label>
              <input id="yo" type="number" className={inp} value={yearObtained}
                onChange={(e) => setYearObtained(e.target.value)} placeholder="2022" disabled={submitting} />
            </div>
            <div>
              <label className={lbl} htmlFor="tpc">{t('forms.total_passed_credits')}</label>
              <input id="tpc" type="number" className={inp} value={totalPassedCredits}
                onChange={(e) => setTotalPassedCredits(e.target.value)} placeholder="60" disabled={submitting} />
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
