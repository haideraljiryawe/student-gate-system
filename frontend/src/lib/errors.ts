import axios from 'axios'

interface ValidationErrorItem {
  loc: (string | number)[]
  msg: string
  type: string
}

/**
 * Turns an Axios error (400 / 422 / network) into a human-readable string.
 * Handles both FastAPI string detail and array-of-ValidationError detail.
 */
export function extractApiError(err: unknown): string {
  if (!axios.isAxiosError(err)) {
    return err instanceof Error ? err.message : 'An unexpected error occurred.'
  }

  const data = err.response?.data

  if (typeof data?.detail === 'string') {
    return data.detail
  }

  if (Array.isArray(data?.detail)) {
    return (data.detail as ValidationErrorItem[])
      .map((e) => {
        const field = e.loc[e.loc.length - 1]
        return field ? `${field}: ${e.msg}` : e.msg
      })
      .join(' • ')
  }

  if (err.response?.status) {
    return `Request failed with status ${err.response.status}.`
  }

  return err.message || 'Network error — please check your connection.'
}
