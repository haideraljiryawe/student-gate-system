import { Navigate } from 'react-router-dom'

/** The base /student route redirects straight to the requests list. */
export default function StudentDashboard() {
  return <Navigate to="/student/requests" replace />
}
