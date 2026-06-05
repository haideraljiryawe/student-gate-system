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

// Reviewer pages
import ReviewerDashboard from './pages/ReviewerDashboard'
import ReviewDetailPage from './pages/reviewer/ReviewDetailPage'

// Officer pages
import OfficerDashboard from './pages/OfficerDashboard'
import RecordDetailPage from './pages/officer/RecordDetailPage'

// Shared pages (all roles)
import CourseGuidePage from './pages/CourseGuidePage'

/** Redirects authenticated users to their role's dashboard. */
function RootRedirect() {
  const { user } = useAuth()
  // ProtectedRoute guarantees user is non-null when this renders
  return <Navigate to={`/${user!.role}`} replace />
}

function App() {
  return (
    <BrowserRouter>
      {/*
       * AuthProvider must be inside BrowserRouter so it can call useNavigate().
       * All auth-aware components (LoginPage, dashboards) are descendants.
       */}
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

            {/* ── Student area ─────────────────────────────────────────── */}
            <Route
              path="/student"
              element={
                <RoleRoute roles={['student']}>
                  <StudentDashboard />
                </RoleRoute>
              }
            />
            <Route
              path="/student/new"
              element={
                <RoleRoute roles={['student']}>
                  <NewRequestPage />
                </RoleRoute>
              }
            />
            <Route
              path="/student/new/add-drop"
              element={
                <RoleRoute roles={['student']}>
                  <AddDropForm />
                </RoleRoute>
              }
            />
            <Route
              path="/student/new/change-major"
              element={
                <RoleRoute roles={['student']}>
                  <ChangeMajorForm />
                </RoleRoute>
              }
            />
            <Route
              path="/student/new/incomplete-grade"
              element={
                <RoleRoute roles={['student']}>
                  <IncompleteGradeForm />
                </RoleRoute>
              }
            />
            <Route
              path="/student/requests"
              element={
                <RoleRoute roles={['student']}>
                  <MyRequestsPage />
                </RoleRoute>
              }
            />
            <Route
              path="/student/requests/:id"
              element={
                <RoleRoute roles={['student']}>
                  <RequestDetailPage />
                </RoleRoute>
              }
            />

            {/* ── Reviewer area ─────────────────────────────────────────── */}
            <Route
              path="/reviewer"
              element={
                <RoleRoute roles={['reviewer']}>
                  <ReviewerDashboard />
                </RoleRoute>
              }
            />
            <Route
              path="/reviewer/:id"
              element={
                <RoleRoute roles={['reviewer']}>
                  <ReviewDetailPage />
                </RoleRoute>
              }
            />

            {/* ── Officer area ──────────────────────────────────────────── */}
            <Route
              path="/officer"
              element={
                <RoleRoute roles={['officer']}>
                  <OfficerDashboard />
                </RoleRoute>
              }
            />
            <Route
              path="/officer/:id"
              element={
                <RoleRoute roles={['officer']}>
                  <RecordDetailPage />
                </RoleRoute>
              }
            />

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
