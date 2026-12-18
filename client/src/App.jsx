import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import RoleRoute from './components/RoleRoute';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ActivateAccountPage from './pages/ActivateAccountPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

const WorkspacePage = lazy(() => import('./pages/WorkspacePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetailsPage = lazy(() => import('./pages/ProjectDetailsPage'));
const TasksPage = lazy(() => import('./pages/TasksPage'));
const IssuesPage = lazy(() => import('./pages/IssuesPage'));
const IssueDetailsPage = lazy(() => import('./pages/IssueDetailsPage'));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const EmployeeProfilePage = lazy(() => import('./pages/EmployeeProfilePage'));
const TeamsDepartmentsPage = lazy(() => import('./pages/TeamsDepartmentsPage'));
const TimesheetsPage = lazy(() => import('./pages/TimesheetsPage'));
const MilestonesPage = lazy(() => import('./pages/MilestonesPage'));
const MilestoneDetailsPage = lazy(() => import('./pages/MilestoneDetailsPage'));
const RisksPage = lazy(() => import('./pages/RisksPage'));
const RiskDetailsPage = lazy(() => import('./pages/RiskDetailsPage'));
const DocumentsPage = lazy(() => import('./pages/DocumentsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function RouteLoader() {
  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Suspense fallback={<RouteLoader />}>
              <Routes>
                <Route element={<PublicRoute />}>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/activate" element={<ActivateAccountPage />} />
                </Route>

                <Route element={<ProtectedRoute />}>
                  <Route path="/" element={<WorkspacePage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                  <Route path="/projects/:projectId/tasks" element={<TasksPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/projects/:projectId/issues" element={<IssuesPage />} />
                  <Route path="/issues" element={<IssuesPage />} />
                  <Route path="/issues/:id" element={<IssueDetailsPage />} />
                  <Route path="/employees" element={<EmployeesPage />} />
                  <Route path="/employees/:id" element={<EmployeeProfilePage />} />
                  <Route path="/teams" element={<TeamsDepartmentsPage />} />
                  <Route path="/timesheets" element={<TimesheetsPage />} />
                  <Route path="/milestones" element={<MilestonesPage />} />
                  <Route path="/milestones/:id" element={<MilestoneDetailsPage />} />
                  <Route path="/projects/:projectId/milestones" element={<MilestonesPage />} />
                  <Route path="/risks" element={<RisksPage />} />
                  <Route path="/risks/:id" element={<RiskDetailsPage />} />
                  <Route path="/projects/:projectId/risks" element={<RisksPage />} />
                  <Route path="/documents" element={<DocumentsPage />} />
                  <Route path="/projects/:projectId/documents" element={<DocumentsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />

                  <Route element={<RoleRoute allowedRoles={['MANAGER']} />}>
                    <Route path="/audit-logs" element={<AuditLogsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
