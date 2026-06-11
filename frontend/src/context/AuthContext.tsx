import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useNavigate } from 'react-router-dom'
import { apiClient, setAuthToken, setUnauthorizedCallback } from '../lib/apiClient'
import type { Role, UserProfile } from '../types/user'

// ─── Constants ───────────────────────────────────────────────────────────────

const SESSION_KEY = 'sgs_token'

function dashboardPath(role: Role) {
  if (role === 'student') return '/student/new'
  return `/${role}`
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuthContextValue {
  user: UserProfile | null
  /** True while the app is restoring a session from sessionStorage on first load. */
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

// ─── Provider ────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const navigate = useNavigate()
  // Keep a ref so the logout callback (module-level) can read the live value
  const tokenRef = useRef<string | null>(null)

  // ── logout ────────────────────────────────────────────────────────────────

  const logout = useCallback(() => {
    tokenRef.current = null
    setAuthToken(null)
    sessionStorage.removeItem(SESSION_KEY)
    setUser(null)
    navigate('/login', { replace: true })
  }, [navigate])

  // Register the 401 → logout callback once (logout is stable via useCallback)
  useEffect(() => {
    setUnauthorizedCallback(logout)
  }, [logout])

  // ── Session restore on first mount ────────────────────────────────────────

  useEffect(() => {
    const stored = sessionStorage.getItem(SESSION_KEY)

    if (!stored) {
      setIsLoading(false)
      return
    }

    // Optimistically assume the token is valid; let /users/me confirm it
    tokenRef.current = stored
    setAuthToken(stored)

    apiClient
      .get<UserProfile>('/users/me')
      .then(({ data }) => {
        setUser(data)
      })
      .catch(() => {
        // Token expired or revoked — clear silently, user will be sent to /login
        tokenRef.current = null
        setAuthToken(null)
        sessionStorage.removeItem(SESSION_KEY)
      })
      .finally(() => {
        setIsLoading(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── login ─────────────────────────────────────────────────────────────────

  const login = useCallback(
    async (email: string, password: string) => {
      const { data: tokenData } = await apiClient.post<{
        access_token: string
        token_type: string
      }>('/auth/login', { email, password })

      const token = tokenData.access_token
      tokenRef.current = token
      setAuthToken(token)
      sessionStorage.setItem(SESSION_KEY, token)

      const { data: profile } = await apiClient.get<UserProfile>('/users/me')
      setUser(profile)

      navigate(dashboardPath(profile.role), { replace: true })
    },
    [navigate],
  )

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
