import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { requestsApi } from '../../lib/requests'
import { extractApiError } from '../../lib/errors'
import { useAuth } from '../../context/AuthContext'
import RequestStatusBadge from '../../components/RequestStatusBadge'
import ApprovalStepper from '../../components/ApprovalStepper'
import DownloadPdfButton from '../../components/DownloadPdfButton'
import RequestStudentPanel from '../../components/RequestStudentPanel'
import type { RequestDetailOut } from '../../types/request'

const inp =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none ' +
  'focus:border-indigo-500 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50 disabled:bg-gray-50'
const lbl = 'block text-sm font-medium text-gray-700 mb-1'

function toTitleCase(s: string) { return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) }
function fmt(v: unknown) { if (v === null || v === undefined) return '—'; if (typeof v === 'boolean') return v ? 'Yes' : 'No'; return String(v) }

const FORM_TYPE_LABEL: Record<string, string> = {
  add_drop: 'Add / Drop',
  change_major: 'Change of Major',
  incomplete_grade: 'Incomplete Grade Request',
}

export default function RegistrarRecordDetailPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [req, setReq] = useState<RequestDetailOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  // ── Step 1 (Enter) fields ──────────────────────────────────────────────────
  const [enteredByName, setEnteredByName] = useState(user?.name ?? '')
  const [enterSig, setEnterSig] = useState('')
  // Academic info — only for change_of_major
  const [cumulativeAvg, setCumulativeAvg] = useState('')
  const [highSchoolAvg, setHighSchoolAvg] = useState('')
  const [highSchoolStream, setHighSchoolStream] = useState('')
  const [yearObtained, setYearObtained] = useState('')
  const [totalPassedCredits, setTotalPassedCredits] = useState('')

  // ── Step 2 (Confirm) fields ───────────────────────────────────────────────
  const [confirmedByName, setConfirmedByName] = useState(user?.name ?? '')
  const [confirmSig, setConfirmSig] = useState('')

  useEffect(() => {
    if (!id) return
    requestsApi.get(parseInt(id))
      .then(setReq)
      .catch((err) => setFetchError(extractApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  const hasEntered = !!(req?.recording?.entered_by_name)
  const alreadyRecorded = req?.status === 'recorded'
  const isChangeMajor = req?.form_type === 'change_major'

  // ── Step 1 submit ─────────────────────────────────────────────────────────

  function validateEnter() {
    const errs: Record<string, string> = {}
    if (!enteredByName.trim()) errs.entered_by_name = 'Name is required'
    if (!enterSig.trim()) errs.enter_sig = 'Signature is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleEnterSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validateEnter() || !req) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      const updated = await requestsApi.recordEnter(req.id, {
        entered_by_name: enteredByName.trim(),
        signature: enterSig.trim(),
        cumulative_avg: cumulativeAvg.trim() || null,
        high_school_avg: highSchoolAvg.trim() || null,
        high_school_stream: highSchoolStream.trim() || null,
        year_obtained: yearObtained ? parseInt(yearObtained) : null,
        total_passed_credits: totalPassedCredits ? parseInt(totalPassedCredits) : null,
      })
      // Reload full detail to check recording state
      const detail = await requestsApi.get(req.id)
      setReq(detail)
      if (updated.status === 'recorded') navigate('/registrar')
    } catch (err) {
      setSubmitError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  // ── Step 2 submit ─────────────────────────────────────────────────────────

  function validateConfirm() {
    const errs: Record<string, string> = {}
    if (!confirmedByName.trim()) errs.confirmed_by_name = 'Name is required'
    if (!confirmSig.trim()) errs.confirm_sig = 'Signature is required'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleConfirmSubmit(e: FormEvent) {
    e.preventDefault()
    if (!validateConfirm() || !req) return
    setSubmitError(null)
    setSubmitting(true)
    try {
      await requestsApi.recordConfirm(req.id, {
        confirmed_by_name: confirmedByName.trim(),
        signature: confirmSig.trim(),
      })
      navigate('/registrar')
    } catch (err) {
      setSubmitError(extractApiError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
    </div>
  )

  if (fetchError || !req) return (
    <div className="max-w-2xl">
      <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 mb-4">
        {fetchError ?? 'Request not found.'}
      </div>
      <button onClick={() => navigate('/registrar')} className="text-sm text-indigo-600 hover:underline">
        ← {t('registrar.back')}
      </button>
    </div>
  )

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <button onClick={() => navigate('/registrar')} className="text-sm text-indigo-600 hover:underline mb-3 block">
          ← {t('registrar.back')}
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">
            {FORM_TYPE_LABEL[req.form_type] ?? req.form_type} — #{req.id}
          </h1>
          <RequestStatusBadge status={req.status} />
          <DownloadPdfButton requestId={req.id} formType={req.form_type} status={req.status} />
        </div>
        <p className="mt-1 text-sm text-gray-500 capitalize">{req.semester} {req.academic_year}</p>
      </div>

      {/* Student information */}
      <RequestStudentPanel student={req.student} />

      {/* Submitted details */}
      <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Submitted Information</h2>
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 text-sm">
          {Object.entries(req.details).filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-gray-500">{toTitleCase(k)}</dt>
              <dd className="font-medium text-gray-900">{fmt(v)}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Course entries */}
      {req.course_entries?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 px-5 py-4 border-b border-gray-100">Course Entries</h2>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Action', 'Course No.', 'Title', 'Cr. Hrs.', 'Section'].map((h) => (
                  <th key={h} className="px-4 py-2 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {req.course_entries.map((ce, i) => (
                <tr key={i} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ce.action === 'add' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {ce.action}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs">{ce.course_no}</td>
                  <td className="px-4 py-2">{ce.title}</td>
                  <td className="px-4 py-2">{ce.cr_hrs}</td>
                  <td className="px-4 py-2 text-gray-500">{ce.section ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Approval timeline */}
      {req.approvals?.length > 0 && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-5">Approval Timeline</h2>
          <ApprovalStepper approvals={req.approvals} />
        </section>
      )}

      {/* Already recorded */}
      {alreadyRecorded && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {t('registrar.already_recorded')}
          </p>
        </section>
      )}

      {/* Step 1 — Enter Record */}
      {!alreadyRecorded && !hasEntered && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">1</span>
            <h2 className="text-sm font-semibold text-gray-700">{t('registrar.enter_section')}</h2>
          </div>

          <form onSubmit={handleEnterSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={lbl} htmlFor="ename">{t('registrar.entered_by_name')}</label>
                <input id="ename" className={`${inp} ${fieldErrors.entered_by_name ? 'border-red-400' : ''}`}
                  value={enteredByName} onChange={(e) => setEnteredByName(e.target.value)} disabled={submitting} />
                {fieldErrors.entered_by_name && <p className="mt-1 text-xs text-red-600">{fieldErrors.entered_by_name}</p>}
              </div>
              <div>
                <label className={lbl} htmlFor="esig">{t('registrar.signature')}</label>
                <input id="esig" className={`${inp} ${fieldErrors.enter_sig ? 'border-red-400' : ''}`}
                  value={enterSig} onChange={(e) => setEnterSig(e.target.value)}
                  placeholder={t('registrar.signature_placeholder')} disabled={submitting} />
                {fieldErrors.enter_sig && <p className="mt-1 text-xs text-red-600">{fieldErrors.enter_sig}</p>}
              </div>
            </div>

            {/* Academic info — change of major only */}
            {isChangeMajor && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 mt-2">
                  {t('registrar.academic_info_section')}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={lbl}>{t('forms.cumulative_avg')}</label>
                    <input className={inp} value={cumulativeAvg} onChange={(e) => setCumulativeAvg(e.target.value)} placeholder="3.50" disabled={submitting} />
                  </div>
                  <div>
                    <label className={lbl}>{t('forms.high_school_avg')}</label>
                    <input className={inp} value={highSchoolAvg} onChange={(e) => setHighSchoolAvg(e.target.value)} placeholder="90.0" disabled={submitting} />
                  </div>
                  <div>
                    <label className={lbl}>{t('forms.high_school_stream')}</label>
                    <input className={inp} value={highSchoolStream} onChange={(e) => setHighSchoolStream(e.target.value)} placeholder="Science" disabled={submitting} />
                  </div>
                  <div>
                    <label className={lbl}>{t('forms.year_obtained')}</label>
                    <input type="number" className={inp} value={yearObtained} onChange={(e) => setYearObtained(e.target.value)} placeholder="2022" disabled={submitting} />
                  </div>
                  <div>
                    <label className={lbl}>{t('forms.total_passed_credits')}</label>
                    <input type="number" className={inp} value={totalPassedCredits} onChange={(e) => setTotalPassedCredits(e.target.value)} placeholder="60" disabled={submitting} />
                  </div>
                </div>
              </div>
            )}

            {submitError && (
              <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">{submitError}</div>
            )}

            <button type="submit" disabled={submitting}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors">
              {submitting ? t('registrar.submitting') : t('registrar.enter_action')}
            </button>
          </form>
        </section>
      )}

      {/* Step 2 — Confirm Record */}
      {!alreadyRecorded && hasEntered && (
        <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-green-500 text-white text-xs font-bold flex items-center justify-center">✓</span>
            <span className="text-sm text-green-700 font-medium">{t('registrar.step1_done')}</span>
          </div>
          <p className="text-xs text-gray-500 mb-5">
            {t('registrar.entered_by_label')}: <span className="font-medium text-gray-800">{String(req.recording.entered_by_name ?? '—')}</span>
          </p>

          <div className="flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">2</span>
            <h2 className="text-sm font-semibold text-gray-700">{t('registrar.confirm_section')}</h2>
          </div>

          <form onSubmit={handleConfirmSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={lbl} htmlFor="cname">{t('registrar.confirmed_by_name')}</label>
                <input id="cname" className={`${inp} ${fieldErrors.confirmed_by_name ? 'border-red-400' : ''}`}
                  value={confirmedByName} onChange={(e) => setConfirmedByName(e.target.value)} disabled={submitting} />
                {fieldErrors.confirmed_by_name && <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmed_by_name}</p>}
              </div>
              <div>
                <label className={lbl} htmlFor="csig">{t('registrar.signature')}</label>
                <input id="csig" className={`${inp} ${fieldErrors.confirm_sig ? 'border-red-400' : ''}`}
                  value={confirmSig} onChange={(e) => setConfirmSig(e.target.value)}
                  placeholder={t('registrar.signature_placeholder')} disabled={submitting} />
                {fieldErrors.confirm_sig && <p className="mt-1 text-xs text-red-600">{fieldErrors.confirm_sig}</p>}
              </div>
            </div>

            {submitError && (
              <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700">{submitError}</div>
            )}

            <button type="submit" disabled={submitting}
              className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors">
              {submitting ? t('registrar.submitting') : t('registrar.confirm_action')}
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
