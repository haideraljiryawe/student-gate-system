import { useTranslation } from 'react-i18next'
import type { RequestStatus } from '../types/request'

const colorMap: Record<RequestStatus, string> = {
  draft: 'bg-gray-100 text-gray-600 border border-gray-200',
  submitted: 'bg-blue-50 text-blue-700 border border-blue-200',
  under_review: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
  approved: 'bg-green-50 text-green-700 border border-green-200',
  rejected: 'bg-red-50 text-red-700 border border-red-200',
  recorded: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
}

export default function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useTranslation()
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorMap[status] ?? colorMap.draft}`}
    >
      {t(`status.${status}`, { defaultValue: status })}
    </span>
  )
}
