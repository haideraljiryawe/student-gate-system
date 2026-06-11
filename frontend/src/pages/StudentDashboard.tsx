import { Navigate } from 'react-router-dom'

/** The base /student route redirects straight to creating a new request. */
export default function StudentDashboard() {
  return <Navigate to="/student/new" replace />
}
