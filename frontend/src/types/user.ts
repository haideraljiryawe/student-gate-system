export type Role = 'student' | 'advisor' | 'instructor' | 'dean' | 'registrar'
export type Faculty = 'IT' | 'Engineering'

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
  faculty?: string | null
  student?: StudentDetails
}
