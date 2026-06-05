import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'

/** Read-only student profile card shown at the top of every request form. */
export default function StudentInfoCard() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const s = user?.student

  if (!s) return null

  const fields: [string, string | null | undefined][] = [
    [t('forms.univ_id'), s.univ_id],
    [t('forms.faculty'), s.faculty],
    [t('forms.major'), s.major],
    [t('forms.mobile'), s.mobile],
    ['Name', user?.name],
    ['Email', user?.email],
  ]

  return (
    <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-4 mb-6">
      <h3 className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-3">
        {t('forms.student_info')}
      </h3>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-gray-500">{label}</dt>
            <dd className="font-medium text-gray-900">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
