import axios from 'axios'

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10_000,
})

// ─── Module-level auth slots (populated by AuthProvider) ─────────────────────

let _token: string | null = null
let _onUnauthorized: (() => void) | null = null

/** Called by AuthProvider whenever the token changes (set on login, null on logout). */
export function setAuthToken(token: string | null): void {
  _token = token
}

/**
 * Called by AuthProvider once on mount.
 * The callback will fire whenever a protected request returns 401.
 */
export function setUnauthorizedCallback(cb: () => void): void {
  _onUnauthorized = cb
}

// ─── Request interceptor — attach Bearer token ────────────────────────────────

apiClient.interceptors.request.use((config) => {
  if (_token) {
    config.headers.Authorization = `Bearer ${_token}`
  }
  return config
})

// ─── Response interceptor — handle 401 globally ──────────────────────────────

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 401 && _onUnauthorized) {
        _onUnauthorized()
      }
      console.error('[API]', error.response?.status, error.response?.data ?? error.message)
    }
    return Promise.reject(error)
  },
)
