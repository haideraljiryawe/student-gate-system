/** Matches GET /courses/{course_no} → CourseOut */
export interface CourseOut {
  id: number
  course_no: string
  title: string
  cr_hrs: number
  faculty: string
  department: string
  prerequisites: string | null
  description: string | null
  is_active: boolean
}

/** Matches GET /courses → CourseListOut */
export interface CourseListOut {
  items: CourseOut[]
  total: number
  page: number
  page_size: number
}

export interface CourseListParams {
  q?: string | null
  faculty?: string | null
  department?: string | null
  page?: number
  page_size?: number
}
