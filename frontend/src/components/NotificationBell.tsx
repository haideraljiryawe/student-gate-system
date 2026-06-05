import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useNotificationContext } from '../context/NotificationContext'
import { useAuth } from '../context/AuthContext'
import type { NotificationOut } from '../types/notification'
import type { Role } from '../types/user'

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string, t: ReturnType<typeof useTranslation>['t']): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000)
  if (seconds < 60) return t('notifications.just_now')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('notifications.minutes_ago', { count: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('notifications.hours_ago', { count: hours })
  return t('notifications.days_ago', { count: Math.floor(hours / 24) })
}

function requestPath(role: Role, requestId: number): string {
  switch (role) {
    case 'advisor':    return `/advisor/${requestId}`
    case 'dean':       return `/dean/${requestId}`
    case 'instructor': return `/instructor/${requestId}`
    case 'registrar':  return `/registrar/${requestId}`
    default:           return `/student/requests/${requestId}`
  }
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function NotificationBell() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { unreadCount, notifications, refresh, markRead, markAllRead } =
    useNotificationContext()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!open) return
    function onMouseDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onMouseDown)
    return () => document.removeEventListener('mousedown', onMouseDown)
  }, [open])

  function handleBellClick() {
    const next = !open
    setOpen(next)
    if (next) refresh()
  }

  async function handleNotificationClick(n: NotificationOut) {
    setOpen(false)
    if (!n.is_read) await markRead(n.id)
    if (n.request_id && user) {
      navigate(requestPath(user.role, n.request_id))
    }
  }

  async function handleMarkAll() {
    await markAllRead()
  }

  return (
    // `relative` is the positioning context for the dropdown
    <div ref={containerRef} className="relative">
      {/* Bell button */}
      <button
        onClick={handleBellClick}
        aria-label={t('notifications.bell_tooltip')}
        title={t('notifications.bell_tooltip')}
        className="relative flex items-center justify-center w-8 h-8 rounded-full text-indigo-200 hover:text-white hover:bg-indigo-600 transition-colors"
      >
        {/* Bell SVG (Heroicons outline) */}
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.75} stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.658 0" />
        </svg>

        {/* Unread badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1 leading-none select-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="absolute top-full mt-2 end-0 w-80 max-h-[420px] overflow-y-auto
                     bg-white rounded-2xl shadow-xl border border-gray-200 z-50 flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 flex-shrink-0">
            <span className="text-sm font-semibold text-gray-900">
              {t('notifications.title')}
              {unreadCount > 0 && (
                <span className="ms-2 inline-flex items-center rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold px-1.5 py-0.5">
                  {unreadCount}
                </span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAll}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-medium transition-colors"
              >
                {t('notifications.mark_all_read')}
              </button>
            )}
          </div>

          {/* Notification list */}
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-gray-400">
              <svg className="h-8 w-8 mb-2 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.658 0" />
              </svg>
              <p className="text-sm">{t('notifications.empty')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => handleNotificationClick(n)}
                    className={`w-full text-start px-4 py-3 transition-colors hover:bg-gray-50 flex items-start gap-3
                      ${!n.is_read ? 'bg-indigo-50/60' : ''}`}
                  >
                    {/* Unread indicator dot */}
                    <span className={`mt-1 flex-shrink-0 w-2 h-2 rounded-full transition-colors
                      ${n.is_read ? 'bg-transparent' : 'bg-indigo-500'}`} />

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm leading-snug break-words
                        ${n.is_read ? 'text-gray-600' : 'text-gray-900 font-medium'}`}>
                        {n.message}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {timeAgo(n.created_at, t)}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
