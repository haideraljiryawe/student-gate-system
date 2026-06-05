import StatusBadge from '../components/StatusBadge'
import { useHealth } from '../hooks/useHealth'
import { useAppContext } from '../context/AppContext'

export default function LandingPage() {
  const { healthData, healthStatus, error, retry } = useHealth()
  const { apiUrl } = useAppContext()

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col items-center justify-center p-6">
      {/* Header */}
      <header className="mb-10 text-center">
        <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-indigo-600 mb-4 shadow-lg">
          <svg
            className="h-8 w-8 text-white"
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
        <h1 className="text-4xl font-extrabold text-indigo-900 tracking-tight">
          Student Gate System
        </h1>
        <p className="mt-2 text-indigo-500 text-lg font-medium">
          University Forms Management Platform
        </p>
      </header>

      {/* Health Card */}
      <main className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
            Backend Health
          </h2>
          <StatusBadge status={healthStatus} />
        </div>

        <div className="rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-600 break-all font-mono">
          {apiUrl}/health
        </div>

        {healthStatus === 'ok' && healthData && (
          <div>
            <p className="mb-1 text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Response
            </p>
            <pre className="rounded-lg bg-gray-50 p-3 text-xs text-gray-700 overflow-auto max-h-48 leading-relaxed">
              {JSON.stringify(healthData, null, 2)}
            </pre>
          </div>
        )}

        {healthStatus === 'error' && (
          <div className="rounded-lg bg-red-50 border border-red-100 px-4 py-3">
            <p className="text-sm text-red-700 font-medium">Connection failed</p>
            <p className="mt-0.5 text-xs text-red-500">{error ?? 'Could not reach the backend.'}</p>
          </div>
        )}

        <button
          onClick={() => void retry()}
          disabled={healthStatus === 'loading'}
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white
                     hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed
                     transition-all duration-150 shadow-sm"
        >
          {healthStatus === 'loading' ? 'Pinging…' : 'Retry Ping'}
        </button>
      </main>

      <footer className="mt-8 text-xs text-indigo-300 select-none">
        Student Gate System &mdash; v0.1.0
      </footer>
    </div>
  )
}
