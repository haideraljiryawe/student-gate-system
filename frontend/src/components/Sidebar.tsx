import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../types/user'

interface NavItem {
  labelKey: string
  to: string
}

const COURSE_GUIDE: NavItem = { labelKey: 'nav.course_guide', to: '/courses' }

const roleNav: Record<Role, NavItem[]> = {
  student: [
    { labelKey: 'nav.new_request', to: '/student/new' },
    { labelKey: 'nav.my_requests', to: '/student/requests' },
    COURSE_GUIDE,
  ],
  reviewer: [
    { labelKey: 'nav.pending_reviews', to: '/reviewer' },
    COURSE_GUIDE,
  ],
  officer: [
    { labelKey: 'nav.records_queue', to: '/officer' },
    COURSE_GUIDE,
  ],
}

export default function Sidebar() {
  const { t } = useTranslation()
  const { user } = useAuth()

  if (!user) return null

  const items = roleNav[user.role]

  return (
    // border-e is the logical (RTL-aware) equivalent of border-r
    <aside className="w-56 flex-shrink-0 bg-white border-e border-gray-200 flex flex-col py-4 shadow-sm">
      <nav className="flex flex-col gap-0.5 px-2">
        {items.map(({ labelKey, to }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`
            }
          >
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
