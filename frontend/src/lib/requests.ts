import { apiClient } from './apiClient'
import type {
  CreatedRequestOut,
  CreateRequestPayload,
  DecisionIn,
  InstructorMarksIn,
  RecordEnterIn,
  RecordConfirmIn,
  RequestDetailOut,
  RequestHistoryOut,
  RequestSummaryOut,
} from '../types/request'

export const requestsApi = {
  list: (): Promise<RequestSummaryOut[]> =>
    apiClient.get<RequestSummaryOut[]>('/requests').then((r) => r.data),

  get: (id: number): Promise<RequestDetailOut> =>
    apiClient.get<RequestDetailOut>(`/requests/${id}`).then((r) => r.data),

  history: (univId: string): Promise<RequestHistoryOut[]> =>
    apiClient
      .get<RequestHistoryOut[]>('/requests/history', { params: { univ_id: univId } })
      .then((r) => r.data),

  create: (payload: CreateRequestPayload): Promise<CreatedRequestOut> =>
    apiClient.post<CreatedRequestOut>('/requests', payload).then((r) => r.data),

  uploadAttachments: (id: number, files: File[]): Promise<RequestDetailOut> => {
    const body = new FormData()
    files.forEach((file) => body.append('files', file))
    return apiClient
      .post<RequestDetailOut>(`/requests/${id}/attachments`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data)
  },

  decide: (id: number, body: DecisionIn): Promise<RequestSummaryOut> =>
    apiClient.patch<RequestSummaryOut>(`/requests/${id}/decision`, body).then((r) => r.data),

  enterMarks: (id: number, body: InstructorMarksIn): Promise<RequestDetailOut> =>
    apiClient.patch<RequestDetailOut>(`/requests/${id}/marks`, body).then((r) => r.data),

  recordEnter: (id: number, body: RecordEnterIn): Promise<RequestSummaryOut> =>
    apiClient.patch<RequestSummaryOut>(`/requests/${id}/record/enter`, body).then((r) => r.data),

  recordConfirm: (id: number, body: RecordConfirmIn): Promise<RequestSummaryOut> =>
    apiClient.patch<RequestSummaryOut>(`/requests/${id}/record/confirm`, body).then((r) => r.data),
}
