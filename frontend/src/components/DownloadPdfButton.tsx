import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { downloadRequestPdf } from '../lib/pdfDownload'
import type { FormType, RequestStatus } from '../types/request'

interface Props {
  requestId: number
  formType: FormType
  status: RequestStatus
}

/**
 * Download PDF button shown when status is approved or recorded.
 * Only enabled (clickable) when status is "recorded" — per the backend rule
 * that PDFs are only generated after the request is fully recorded.
 * Shows disabled with tooltip when approved-but-not-yet-recorded.
 */
export default function DownloadPdfButton({ requestId, formType, status }: Props) {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (status !== 'approved' && status !== 'recorded') return null

  const isEnabled = status === 'recorded'

  async function handleClick() {
    if (!isEnabled) return
    setLoading(true)
    setErrorMsg(null)
    const code = await downloadRequestPdf(requestId, formType)
    if (code) {
      setErrorMsg(
        code === 'forbidden'
          ? t('pdf.error_forbidden')
          : code === 'not_found'
            ? t('pdf.error_not_found')
            : t('pdf.error_generic'),
      )
    }
    setLoading(false)
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        onClick={handleClick}
        disabled={!isEnabled || loading}
        title={!isEnabled ? t('pdf.available_after_recording') : undefined}
        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold
                    shadow-sm transition-colors
                    ${isEnabled
                      ? 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed'
                      : 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
                    }`}
      >
        {loading ? (
          <>
            <span className="animate-spin h-4 w-4 rounded-full border-2 border-gray-400 border-t-transparent" />
            {t('pdf.downloading')}
          </>
        ) : (
          <>
            <svg
              className={`h-4 w-4 ${isEnabled ? 'text-gray-500' : 'text-gray-400'}`}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            {t('pdf.download')}
          </>
        )}
      </button>
      {/* Tooltip text below the button when not yet enabled */}
      {!isEnabled && (
        <p className="text-xs text-gray-400">{t('pdf.available_after_recording')}</p>
      )}
      {errorMsg && (
        <p className="text-xs text-red-600">{errorMsg}</p>
      )}
    </div>
  )
}
