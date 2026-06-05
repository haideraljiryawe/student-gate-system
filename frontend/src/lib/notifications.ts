import { apiClient } from './apiClient'
import type { NotificationListOut, NotificationOut } from '../types/notification'

export const notificationsApi = {
  list: (unreadOnly = false): Promise<NotificationListOut> =>
    apiClient
      .get<NotificationListOut>('/notifications', { params: { unread_only: unreadOnly } })
      .then((r) => r.data),

  markRead: (id: number): Promise<NotificationOut> =>
    apiClient
      .patch<NotificationOut>(`/notifications/${id}/read`)
      .then((r) => r.data),

  markAllRead: (): Promise<NotificationListOut> =>
    apiClient
      .patch<NotificationListOut>('/notifications/read-all')
      .then((r) => r.data),
}
