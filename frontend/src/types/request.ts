// ── Enums ─────────────────────────────────────────────────────────────────────

export type RequestStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'recorded'

export type FormType = 'add_drop' | 'change_major' | 'incomplete_grade'

export type Semester = 'fall' | 'spring' | 'summer'

export type CourseAction = 'add' | 'drop'

export type ApprovalDecision = 'pending' | 'approved' | 'rejected'

// ── Shared ────────────────────────────────────────────────────────────────────

export interface AttachmentIn {
  filename: string
  path: string
  content_type: string
  size: number
}

export interface AttachmentOut {
  filename: string
  path: string
  content_type: string
  size: number
}

export interface CourseEntryIn {
  action: CourseAction
  course_no: string
  title: string
  cr_hrs: number
  section?: string | null
}

export interface CourseEntryOut {
  action: CourseAction
  course_no: string
  title: string
  cr_hrs: number
  section: string | null
}

// ── Request create payloads ───────────────────────────────────────────────────

export interface AddDropRequestCreate {
  form_type: 'add_drop'
  semester: Semester
  academic_year: string
  is_visitor?: boolean
  current_credits: number
  course_entries: CourseEntryIn[]
  attachments?: AttachmentIn[]
}

export interface ChangeMajorRequestCreate {
  form_type: 'change_major'
  semester: Semester
  academic_year: string
  from_faculty: string
  from_major: string
  to_faculty: string
  to_major: string
  /** Numeric value or numeric string, e.g. "3.50" */
  cumulative_avg?: number | string | null
  high_school_avg?: number | string | null
  high_school_stream?: string | null
  year_obtained?: number | null
  total_passed_credits?: number | null
  attachments?: AttachmentIn[]
}

export interface IncompleteGradeRequestCreate {
  form_type: 'incomplete_grade'
  semester: Semester
  academic_year: string
  course_no: string
  course_title: string
  section?: string | null
  reason: string
  midterm?: number | string | null
  participation?: number | string | null
  project?: number | string | null
  makeup_exam_datetime?: string | null
  attachments?: AttachmentIn[]
}

export type CreateRequestPayload =
  | AddDropRequestCreate
  | ChangeMajorRequestCreate
  | IncompleteGradeRequestCreate

// ── Response shapes ───────────────────────────────────────────────────────────

export interface CreatedRequestOut {
  id: number
  status: RequestStatus
}

export interface RequestSummaryOut {
  id: number
  form_type: FormType
  semester: Semester
  academic_year: string
  status: RequestStatus
  student_id: number
}

export interface ApprovalOut {
  approver_role: string
  approver_name: string
  decision: ApprovalDecision
  comment: string | null
  signature: string | null
  decided_at: string | null
}

export interface RequestDetailOut {
  id: number
  form_type: FormType
  semester: Semester
  academic_year: string
  status: RequestStatus
  student_id: number
  /** All form-specific fields (open object). */
  details: Record<string, unknown>
  course_entries: CourseEntryOut[]
  attachments: AttachmentOut[]
  approvals: ApprovalOut[]
}

// ── Action payloads ───────────────────────────────────────────────────────────

export interface DecisionIn {
  decision: 'approved' | 'rejected'
  comment?: string | null
  signature: string
}

export interface RecordIn {
  officer_name: string
  signature: string
  recorded_at?: string | null
}
