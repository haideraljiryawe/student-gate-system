import { useState, useEffect, useCallback } from 'react'
import { apiClient } from '../lib/apiClient'

export type HealthStatus = 'loading' | 'ok' | 'error'

export interface HealthData {
  status: string
  [key: string]: unknown
}

export function useHealth() {
  const [healthData, setHealthData] = useState<HealthData | null>(null)
  const [healthStatus, setHealthStatus] = useState<HealthStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const ping = useCallback(async () => {
    setHealthStatus('loading')
    setError(null)
    try {
      const { data } = await apiClient.get<HealthData>('/health')
      setHealthData(data)
      setHealthStatus('ok')
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unknown error'
      setError(message)
      setHealthStatus('error')
      setHealthData(null)
    }
  }, [])

  useEffect(() => {
    void ping()
  }, [ping])

  return { healthData, healthStatus, error, retry: ping }
}
