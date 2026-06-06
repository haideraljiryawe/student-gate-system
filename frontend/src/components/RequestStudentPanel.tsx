import { useTranslation } from 'react-i18next'
import type { RequestStudentOut } from '../types/request'

interface Props {
  student: RequestStudentOut
}

/**
 * Prominent student-info card shown to staff (advisor, instructor, dean,
 * registrar) at the top of every request detail view.
 */
export default function RequestStudentPanel({ student }: Props) {
  const { t } = useTranslation()

  const fields: [string, string | null][] = [
    [t('student_panel.univ_id'),   student.univ_id],
    [t('student_panel.full_name'), student.full_name],
    [t('student_panel.faculty'),   student.faculty],
    [t('student_panel.major'),     student.major],
    [t('student_panel.mobile'),    student.mobile],
  ]

  return (
    <section className="rounded-2xl bg-indigo-50 border border-indigo-100 p-5">
      <h2 className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-3">
        {t('student_panel.title')}
      </h2>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-sm">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-indigo-400 font-medium">{label}</dt>
            <dd className="mt-0.5 font-semibold text-gray-900">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
