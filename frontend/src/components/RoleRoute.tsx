import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../types/user'
import NotAuthorized from '../pages/NotAuthorized'

interface RoleRouteProps {
  roles: Role[]
  children: React.ReactNode
}

/**
 * Renders children only when the current user's role is in the allowed list.
 * Falls back to <NotAuthorized /> (shown inside the app layout) otherwise.
 */
export default function RoleRoute({ roles, children }: RoleRouteProps) {
  const { user } = useAuth()

  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <NotAuthorized />

  return <>{children}</>
}
