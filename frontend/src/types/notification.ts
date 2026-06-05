export interface NotificationOut {
  id: number
  user_id: number
  request_id: number | null
  type: string
  message: string
  is_read: boolean
  created_at: string
}

export interface NotificationListOut {
  unread_count: number
  items: NotificationOut[]
}
