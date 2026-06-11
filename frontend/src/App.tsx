import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import RoleRoute from './components/RoleRoute'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'

// Student pages
import StudentDashboard from './pages/StudentDashboard'
import NewRequestPage from './pages/student/NewRequestPage'
import AddDropForm from './pages/student/AddDropForm'
import ChangeMajorForm from './pages/student/ChangeMajorForm'
import IncompleteGradeForm from './pages/student/IncompleteGradeForm'
import MyRequestsPage from './pages/student/MyRequestsPage'
import RequestDetailPage from './pages/student/RequestDetailPage'

// Advisor pages
import AdvisorDashboard from './pages/advisor/AdvisorDashboard'
import AdvisorReviewPage from './pages/advisor/AdvisorReviewPage'

// Instructor pages
import InstructorDashboard from './pages/instructor/InstructorDashboard'
import MarkEntryPage from './pages/instructor/MarkEntryPage'

// Dean pages
import DeanDashboard from './pages/dean/DeanDashboard'
import DeanReviewPage from './pages/dean/DeanReviewPage'

// Registrar pages
import RegistrarDashboard from './pages/registrar/RegistrarDashboard'
import RegistrarRecordDetailPage from './pages/registrar/RecordDetailPage'
import RegistrarHistoryPage from './pages/registrar/HistoryPage'

// Shared pages (all roles)
import CourseGuidePage from './pages/CourseGuidePage'
import type { Role } from './types/user'

function dashboardPath(role: Role) {
  if (role === 'student') return '/student/new'
  return `/${role}`
}

function RootRedirect() {
  const { user } = useAuth()
  return <Navigate to={dashboardPath(user!.role)} replace />
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* ── Public ──────────────────────────────────────────────────── */}
          <Route path="/login" element={<LoginPage />} />

          {/* ── Protected — all share the authenticated app layout ───────── */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* / → role dashboard */}
            <Route path="/" element={<RootRedirect />} />

            {/* ── Student ──────────────────────────────────────────────── */}
            <Route path="/student" element={<RoleRoute roles={['student']}><StudentDashboard /></RoleRoute>} />
            <Route path="/student/new" element={<RoleRoute roles={['student']}><NewRequestPage /></RoleRoute>} />
            <Route path="/student/new/add-drop" element={<RoleRoute roles={['student']}><AddDropForm /></RoleRoute>} />
            <Route path="/student/new/change-major" element={<RoleRoute roles={['student']}><ChangeMajorForm /></RoleRoute>} />
            <Route path="/student/new/incomplete-grade" element={<RoleRoute roles={['student']}><IncompleteGradeForm /></RoleRoute>} />
            <Route path="/student/requests" element={<RoleRoute roles={['student']}><MyRequestsPage /></RoleRoute>} />
            <Route path="/student/requests/:id" element={<RoleRoute roles={['student']}><RequestDetailPage /></RoleRoute>} />

            {/* ── Advisor ──────────────────────────────────────────────── */}
            <Route path="/advisor" element={<RoleRoute roles={['advisor']}><AdvisorDashboard /></RoleRoute>} />
            <Route path="/advisor/:id" element={<RoleRoute roles={['advisor']}><AdvisorReviewPage /></RoleRoute>} />

            {/* ── Instructor ───────────────────────────────────────────── */}
            <Route path="/instructor" element={<RoleRoute roles={['instructor']}><InstructorDashboard /></RoleRoute>} />
            <Route path="/instructor/:id" element={<RoleRoute roles={['instructor']}><MarkEntryPage /></RoleRoute>} />

            {/* ── Dean ─────────────────────────────────────────────────── */}
            <Route path="/dean" element={<RoleRoute roles={['dean']}><DeanDashboard /></RoleRoute>} />
            <Route path="/dean/:id" element={<RoleRoute roles={['dean']}><DeanReviewPage /></RoleRoute>} />

            {/* ── Registrar ────────────────────────────────────────────── */}
            <Route path="/registrar" element={<RoleRoute roles={['registrar']}><RegistrarDashboard /></RoleRoute>} />
            <Route path="/registrar/history" element={<RoleRoute roles={['registrar']}><RegistrarHistoryPage /></RoleRoute>} />
            <Route path="/registrar/:id" element={<RoleRoute roles={['registrar']}><RegistrarRecordDetailPage /></RoleRoute>} />

            {/* ── Shared — all authenticated roles ──────────────────────── */}
            <Route path="/courses" element={<CourseGuidePage />} />
          </Route>

          {/* ── Catch-all ────────────────────────────────────────────────── */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
