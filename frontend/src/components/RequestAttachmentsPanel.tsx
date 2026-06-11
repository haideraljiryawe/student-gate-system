import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiClient } from '../lib/apiClient'
import type { AttachmentOut } from '../types/request'

interface RequestAttachmentsPanelProps {
  attachments: AttachmentOut[]
}

export default function RequestAttachmentsPanel({ attachments }: RequestAttachmentsPanelProps) {
  const { t } = useTranslation()
  const [viewingIndex, setViewingIndex] = useState<number | null>(null)
  const [viewError, setViewError] = useState<string | null>(null)

  async function handleView(attachment: AttachmentOut, index: number) {
    setViewError(null)

    if (/^https?:\/\//i.test(attachment.path)) {
      window.open(attachment.path, '_blank', 'noopener,noreferrer')
      return
    }

    if (!attachment.path.startsWith('/requests/')) {
      setViewError('This attachment was saved before file upload support was added. Please upload it again.')
      return
    }

    setViewingIndex(index)
    try {
      const response = await apiClient.get<Blob>(attachment.path, { responseType: 'blob' })
      const headerContentType = response.headers['content-type']
      const contentType = typeof headerContentType === 'string' ? headerContentType : attachment.content_type
      const blob = new Blob([response.data], { type: contentType })
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      setViewError('Could not open this attachment.')
    } finally {
      setViewingIndex(null)
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-700 mb-3">{t('requests.attachments')}</h2>
      {!attachments?.length ? (
        <p className="text-sm text-gray-400">{t('requests.no_attachments')}</p>
      ) : (
        <ul className="space-y-1">
          {attachments.map((attachment, index) => (
            <li
              key={`${attachment.filename}-${index}`}
              className="text-sm text-gray-700 flex items-center gap-3 rounded-lg border border-gray-100 px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <svg
                  className="h-4 w-4 text-gray-400 flex-shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 002.112 2.13"
                  />
                </svg>
                <span className="truncate">{attachment.filename}</span>
                <span className="text-gray-400 text-xs flex-shrink-0">({Math.round(attachment.size / 1024)} KB)</span>
              </div>
              <button
                type="button"
                onClick={() => void handleView(attachment, index)}
                disabled={viewingIndex === index}
                className="flex-shrink-0 rounded-lg border border-indigo-200 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
              >
                {viewingIndex === index ? 'Opening...' : t('requests.view')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {viewError && <p className="mt-2 text-xs text-red-600">{viewError}</p>}
    </section>
  )
}
