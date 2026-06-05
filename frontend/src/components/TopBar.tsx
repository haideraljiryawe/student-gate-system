import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'
import i18n from '../i18n'

function toggleLanguage() {
  const next = i18n.language === 'en' ? 'ar' : 'en'
  void i18n.changeLanguage(next)
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.lang = next
}

export default function TopBar() {
  const { t } = useTranslation()
  const { user, logout } = useAuth()

  return (
    <header className="h-14 flex-shrink-0 bg-indigo-700 text-white flex items-center px-4 gap-3 shadow-md z-10">
      {/* Brand */}
      <span className="font-bold text-sm tracking-tight select-none flex-1">
        {t('app_name')}
      </span>

      {/* User pill */}
      {user && (
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-indigo-200 bg-indigo-800 rounded-full px-3 py-1">
          <span className="font-medium text-white">{user.name}</span>
          <span className="opacity-60">&bull;</span>
          <span className="capitalize">{user.role}</span>
        </span>
      )}

      {/* Language toggle */}
      <button
        onClick={toggleLanguage}
        className="text-xs bg-indigo-600 hover:bg-indigo-500 rounded px-2.5 py-1 transition-colors"
        aria-label="Toggle language"
      >
        {t('topbar.language')}
      </button>

      {/* Notification bell — only when authenticated */}
      {user && <NotificationBell />}

      {/* Logout */}
      <button
        onClick={logout}
        className="text-xs bg-indigo-800 hover:bg-indigo-900 rounded px-3 py-1 transition-colors"
      >
        {t('topbar.logout')}
      </button>
    </header>
  )
}
