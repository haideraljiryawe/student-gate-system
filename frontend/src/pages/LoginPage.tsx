import { type FormEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import i18n from '../i18n'

function toggleLanguage() {
  const next = i18n.language === 'en' ? 'ar' : 'en'
  void i18n.changeLanguage(next)
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
  document.documentElement.lang = next
}

export default function LoginPage() {
  const { t } = useTranslation()
  const { user, isLoading, login } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Already authenticated → skip login, jump straight to dashboard
  if (!isLoading && user) {
    return <Navigate to={user.role === 'student' ? '/student/new' : `/${user.role}`} replace />
  }

  // Session restore in progress
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <span className="animate-spin h-8 w-8 rounded-full border-4 border-indigo-600 border-t-transparent" />
      </div>
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      // Navigation is handled inside login()
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setError(t('login.error_invalid'))
      } else {
        setError(t('login.error_generic'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-6">
      {/* Logo / brand */}
      <header className="mb-8 text-center">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-indigo-600 mb-4 shadow-lg">
          <svg
            className="h-7 w-7 text-white"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 3.741-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5"
            />
          </svg>
        </div>
        <h1 className="text-3xl font-extrabold text-indigo-900 tracking-tight">
          {t('app_name')}
        </h1>
        <p className="mt-1 text-sm text-indigo-500">{t('app_subtitle')}</p>
      </header>

      {/* Login card */}
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-7">
        <h2 className="text-lg font-semibold text-gray-800 mb-5">{t('login.title')}</h2>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              {t('login.email')}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              placeholder={t('login.email_placeholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm outline-none
                         focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500
                         disabled:bg-gray-50 disabled:opacity-60"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              {t('login.password')}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder={t('login.password_placeholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm outline-none
                         focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500
                         disabled:bg-gray-50 disabled:opacity-60"
            />
          </div>

          {/* Inline error */}
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-100 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting || !email || !password}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white
                       hover:bg-indigo-700 active:scale-[0.98]
                       disabled:opacity-50 disabled:cursor-not-allowed
                       transition-all duration-150 shadow-sm"
          >
            {submitting ? t('login.loading') : t('login.submit')}
          </button>
        </form>
      </div>

      {/* Language toggle */}
      <button
        onClick={toggleLanguage}
        className="mt-6 text-xs text-indigo-400 hover:text-indigo-600 transition-colors"
      >
        {t('topbar.language')}
      </button>

      <footer className="mt-3 text-xs text-indigo-300 select-none">
        Student Gate System &mdash; v0.1.0
      </footer>
    </div>
  )
}
