import { apiClient } from './apiClient'
import type {
  CreatedRequestOut,
  CreateRequestPayload,
  DecisionIn,
  RecordIn,
  RequestDetailOut,
  RequestSummaryOut,
} from '../types/request'

export const requestsApi = {
  list: (): Promise<RequestSummaryOut[]> =>
    apiClient.get<RequestSummaryOut[]>('/requests').then((r) => r.data),

  get: (id: number): Promise<RequestDetailOut> =>
    apiClient.get<RequestDetailOut>(`/requests/${id}`).then((r) => r.data),

  create: (payload: CreateRequestPayload): Promise<CreatedRequestOut> =>
    apiClient.post<CreatedRequestOut>('/requests', payload).then((r) => r.data),

  decide: (id: number, body: DecisionIn): Promise<RequestSummaryOut> =>
    apiClient
      .patch<RequestSummaryOut>(`/requests/${id}/decision`, body)
      .then((r) => r.data),

  record: (id: number, body: RecordIn): Promise<RequestSummaryOut> =>
    apiClient
      .patch<RequestSummaryOut>(`/requests/${id}/record`, body)
      .then((r) => r.data),
}
