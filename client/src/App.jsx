import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import RoleRoute from './components/RoleRoute';
import { AuthProvider } from './context/AuthContext';
import ActivateAccountPage from './pages/ActivateAccountPage';
import AuditLogsPage from './pages/AuditLogsPage';
import DashboardPage from './pages/DashboardPage';
import DocumentsPage from './pages/DocumentsPage';
import EmployeeProfilePage from './pages/EmployeeProfilePage';
import EmployeesPage from './pages/EmployeesPage';
import IssueDetailsPage from './pages/IssueDetailsPage';
import IssuesPage from './pages/IssuesPage';
import LoginPage from './pages/LoginPage';
import MilestoneDetailsPage from './pages/MilestoneDetailsPage';
import MilestonesPage from './pages/MilestonesPage';
import NotificationsPage from './pages/NotificationsPage';
import ProjectDetailsPage from './pages/ProjectDetailsPage';
import ProjectsPage from './pages/ProjectsPage';
import RegisterPage from './pages/RegisterPage';
import RiskDetailsPage from './pages/RiskDetailsPage';
import RisksPage from './pages/RisksPage';
import TasksPage from './pages/TasksPage';
import TeamsDepartmentsPage from './pages/TeamsDepartmentsPage';
import TimesheetsPage from './pages/TimesheetsPage';
import WorkspacePage from './pages/WorkspacePage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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

            <Route element={<RoleRoute allowedRoles={['MANAGER']} />}>
              <Route path="/audit-logs" element={<AuditLogsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
