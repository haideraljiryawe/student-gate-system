import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'

export default function NotAuthorized() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const backPath = user ? `/${user.role}` : '/login'

  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
        <svg
          className="h-8 w-8 text-red-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18.364 18.364A9 9 0 0 0 5.636 5.636m12.728 12.728A9 9 0 0 1 5.636 5.636m12.728 12.728L5.636 5.636"
          />
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">{t('not_authorized.title')}</h1>
      <p className="text-gray-500 mb-7 max-w-xs text-sm">{t('not_authorized.message')}</p>
      <Link
        to={backPath}
        className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white
                   hover:bg-indigo-700 transition-colors"
      >
        {t('not_authorized.back')}
      </Link>
    </div>
  )
}
