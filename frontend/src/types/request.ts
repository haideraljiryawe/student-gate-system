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
export type Faculty = 'IT' | 'Engineering'

// ── Shared ────────────────────────────────────────────────────────────────────

export interface AttachmentIn {
  filename: string
  path: string
  content_type: string
  size: number
}

export interface AttachmentOut {
  id: number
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

/** Student info embedded in RequestDetailOut — from RequestStudentOut schema. */
export interface RequestStudentOut {
  univ_id: string
  full_name: string
  faculty: string
  major: string
  mobile: string | null
}

// ── Request create payloads ───────────────────────────────────────────────────

export interface AddDropRequestCreate {
  form_type: 'add_drop'
  semester: Semester
  academic_year: string
  is_visitor?: boolean
  current_credits: number
  student_signature: string
  course_entries: CourseEntryIn[]
  attachments?: AttachmentIn[]
}

export interface ChangeMajorRequestCreate {
  form_type: 'change_major'
  semester: Semester
  academic_year: string
  from_faculty: Faculty
  from_major: string
  to_faculty: Faculty
  to_major: string
  student_signature: string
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
  student_signature: string
  submitted_at?: string | null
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
  sequence_order: number
  step_key: string | null
  faculty: string | null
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
  student: RequestStudentOut
  details: Record<string, unknown>
  recording: Record<string, unknown>
  course_entries: CourseEntryOut[]
  attachments: AttachmentOut[]
  approvals: ApprovalOut[]
}

/** Returned by GET /requests/history?univ_id= */
export interface RequestHistoryOut {
  id: number
  form_type: FormType
  semester: Semester
  academic_year: string
  status: RequestStatus
  submitted_at: string
  recorded_at: string | null
  is_recorded: boolean
}

// ── Action payloads ───────────────────────────────────────────────────────────

export interface DecisionIn {
  decision: 'approved' | 'rejected'
  comment?: string | null
  signature: string
  makeup_exam_datetime?: string | null
}

export interface InstructorMarksIn {
  midterm: number | string
  participation: number | string
  project: number | string
}

export interface RecordEnterIn {
  entered_by_name: string
  signature: string
  entered_at?: string | null
  cumulative_avg?: number | string | null
  high_school_avg?: number | string | null
  high_school_stream?: string | null
  year_obtained?: number | null
  total_passed_credits?: number | null
}

export interface RecordConfirmIn {
  confirmed_by_name: string
  signature: string
  confirmed_at?: string | null
}
