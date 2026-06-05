import axios from 'axios'
import { apiClient } from './apiClient'
import type { FormType } from '../types/request'

// ── Filename prefix per form type ─────────────────────────────────────────────

const PDF_PREFIX: Record<FormType, string> = {
  add_drop: 'AddDrop',
  change_major: 'ChangeMajor',
  incomplete_grade: 'IncompleteGrade',
}

// ── Error codes returned to the caller for i18n mapping ──────────────────────

export type PdfDownloadErrorCode = 'forbidden' | 'not_found' | 'generic'

/**
 * Fetches GET /requests/{id}/pdf with the app's auth token and triggers a
 * browser download. Returns null on success or an error code on failure.
 *
 * NOTE: GET /requests/{id}/pdf is not yet in the OpenAPI spec as of this
 * implementation — it will 404 until the backend adds the endpoint.
 */
export async function downloadRequestPdf(
  requestId: number,
  formType: FormType,
): Promise<PdfDownloadErrorCode | null> {
  try {
    const response = await apiClient.get(`/requests/${requestId}/pdf`, {
      responseType: 'blob',
    })

    // Sanity-check: the backend should return application/pdf
    const contentType = (response.headers['content-type'] as string | undefined) ?? ''
    if (!contentType.includes('pdf')) {
      // Received non-PDF (e.g. the blob is actually a JSON error body)
      return 'generic'
    }

    const blob = new Blob([response.data as BlobPart], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const prefix = PDF_PREFIX[formType] ?? 'Request'
    link.href = url
    link.download = `${prefix}_request_${requestId}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    // Short delay before revoke so the download has time to start
    setTimeout(() => URL.revokeObjectURL(url), 1_000)
    return null
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status
      if (status === 403) return 'forbidden'
      if (status === 404) return 'not_found'
    }
    return 'generic'
  }
}
