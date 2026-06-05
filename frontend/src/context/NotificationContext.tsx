import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { notificationsApi } from '../lib/notifications'
import type { NotificationListOut, NotificationOut } from '../types/notification'

// ── Types ──────────────────────────────────────────────────────────────────────

interface NotificationContextValue {
  unreadCount: number
  notifications: NotificationOut[]
  loading: boolean
  refresh: () => void
  markRead: (id: number) => Promise<void>
  markAllRead: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined)

const EMPTY: NotificationListOut = { unread_count: 0, items: [] }
const POLL_INTERVAL_MS = 30_000

// ── Provider ───────────────────────────────────────────────────────────────────

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<NotificationListOut>(EMPTY)
  const [loading, setLoading] = useState(true)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)
    try {
      const result = await notificationsApi.list()
      if (mountedRef.current) setData(result)
    } catch {
      // Silent — background poll should never crash the UI
    } finally {
      if (showLoading && mountedRef.current) setLoading(false)
    }
  }, [])

  // Initial fetch + periodic poll. Cleans up on logout (AppLayout unmounts).
  useEffect(() => {
    fetchData(true)
    const id = setInterval(() => fetchData(false), POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [fetchData])

  const markRead = useCallback(async (notifId: number) => {
    try {
      await notificationsApi.markRead(notifId)
      if (mountedRef.current) {
        setData((prev) => ({
          unread_count: Math.max(0, prev.unread_count - 1),
          items: prev.items.map((n) =>
            n.id === notifId ? { ...n, is_read: true } : n,
          ),
        }))
      }
    } catch {
      // ignore
    }
  }, [])

  const markAllRead = useCallback(async () => {
    try {
      const updated = await notificationsApi.markAllRead()
      if (mountedRef.current) setData(updated)
    } catch {
      // ignore
    }
  }, [])

  return (
    <NotificationContext.Provider
      value={{
        unreadCount: data.unread_count,
        notifications: data.items,
        loading,
        refresh: () => fetchData(false),
        markRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

// ── Hook ───────────────────────────────────────────────────────────────────────

export function useNotificationContext(): NotificationContextValue {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error('useNotificationContext must be inside NotificationProvider')
  return ctx
}
