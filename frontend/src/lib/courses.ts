import { apiClient } from './apiClient'
import type { CourseListOut, CourseListParams, CourseOut } from '../types/course'

export const coursesApi = {
  list: (params?: CourseListParams): Promise<CourseListOut> =>
    apiClient.get<CourseListOut>('/courses', { params }).then((r) => r.data),

  get: (courseNo: string): Promise<CourseOut> =>
    apiClient
      .get<CourseOut>(`/courses/${encodeURIComponent(courseNo)}`)
      .then((r) => r.data),
}
