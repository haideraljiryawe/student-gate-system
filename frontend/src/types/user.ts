export type Role = 'student' | 'reviewer' | 'officer'

export interface StudentDetails {
  univ_id: string
  faculty: string
  major: string
  mobile: string | null
}

export interface UserProfile {
  id: number
  name: string
  email: string
  role: Role
  /** Present only when role === 'student' */
  student?: StudentDetails
}
