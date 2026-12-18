import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import DataTable from '../components/ui/DataTable';
import * as authService from '../services/authService';
import * as dashboardService from '../services/dashboardService';
import * as documentService from '../services/documentService';
import * as employeeService from '../services/employeeService';
import * as issueService from '../services/issueService';
import * as milestoneService from '../services/milestoneService';
import * as notificationService from '../services/notificationService';
import * as organizationService from '../services/organizationService';
import * as projectService from '../services/projectService';
import * as riskService from '../services/riskService';
import * as searchService from '../services/searchService';
import * as taskService from '../services/taskService';
import * as timesheetService from '../services/timesheetService';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
  };
});

vi.mock('../services/searchService', () => ({
  searchWorkspace: vi.fn(),
}));

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

vi.mock('../services/projectService', () => ({
  listProjects: vi.fn(),
  getProjectById: vi.fn(),
  addProjectMember: vi.fn(),
  removeProjectMember: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));

vi.mock('../services/taskService', () => ({
  listProjectTasks: vi.fn(),
}));

vi.mock('../services/issueService', () => ({
  listProjectIssues: vi.fn(),
}));

vi.mock('../services/milestoneService', () => ({
  listProjectMilestones: vi.fn(),
  listAccessibleMilestones: vi.fn(),
}));

vi.mock('../services/riskService', () => ({
  listProjectRisks: vi.fn(),
  listAccessibleRisks: vi.fn(),
}));

vi.mock('../services/documentService', () => ({
  listProjectDocuments: vi.fn(),
  listAccessibleDocuments: vi.fn(),
}));

vi.mock('../services/timesheetService', () => ({
  getMyTimesheet: vi.fn(),
  listManagerTimesheets: vi.fn(),
}));

vi.mock('../services/dashboardService', () => ({
  getAllDashboardData: vi.fn(),
  getManagerDashboard: vi.fn(),
  getEmployeeDashboard: vi.fn(),
  getDashboardActivity: vi.fn(),
}));

vi.mock('../services/employeeService', () => ({
  listEmployees: vi.fn(),
  getEmployeeProfile: vi.fn(),
}));

vi.mock('../services/organizationService', () => ({
  listDepartments: vi.fn(),
  listTeams: vi.fn(),
}));

const managerUser = {
  id: 'mgr-1',
  employeeId: 'EMP-0001',
  name: 'Grace Hopper',
  email: 'grace@devtrack.test',
  role: 'MANAGER',
};

const employeeUser = {
  id: 'emp-1',
  employeeId: 'EMP-0002',
  name: 'Ada Lovelace',
  email: 'ada@devtrack.test',
  role: 'EMPLOYEE',
};

describe('Phase 3 Enterprise UI/UX & Product Maturity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.classList.remove('dark');
    window.localStorage.clear();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(managerUser);
    notificationService.listNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
  });

  afterEach(() => {
    document.documentElement.classList.remove('dark');
    window.localStorage.clear();
  });

  it('switches and persists light/dark theme via Settings and top bar toggle', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/settings');

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Dark Mode/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('devtrack_theme')).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem('devtrack_theme')).toBe('light');
  });

  it('performs debounced global search across workspace entities and opens responsive mobile drawer', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/settings');

    searchService.searchWorkspace.mockResolvedValue({
      projects: [{ id: 'proj-1', name: 'Apollo Core', status: 'active' }],
      tasks: [{ id: 'task-1', title: 'Build API cache', status: 'in-progress', projectId: 'proj-1', projectName: 'Apollo Core' }],
      issues: [{ id: 'issue-1', title: 'Cache invalidation bug', severity: 'high', status: 'open' }],
      employees: [{ id: 'emp-1', name: 'Ada Lovelace', designation: 'Staff Engineer' }],
      milestones: [],
      risks: [],
      documents: [],
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Global search');
    await user.type(searchInput, 'Apollo');

    await waitFor(() => {
      expect(searchService.searchWorkspace).toHaveBeenCalledWith('Apollo');
      expect(screen.getByRole('region', { name: 'Global search results' })).toBeInTheDocument();
    });

    expect(screen.getByText('Apollo Core')).toBeInTheDocument();
    expect(screen.getByText('Build API cache')).toBeInTheDocument();
    expect(screen.getByText('Cache invalidation bug')).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();

    // Responsive mobile drawer toggle
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close navigation menu' }));
    expect(screen.queryByRole('button', { name: 'Close navigation menu' })).not.toBeInTheDocument();
  });

  it('groups notifications by date (Today / Earlier) in Notification Center', async () => {
    window.history.pushState({}, '', '/notifications');
    const nowIso = new Date().toISOString();

    notificationService.listNotifications.mockResolvedValue({
      notifications: [
        {
          id: 'n-today',
          title: 'Today Alert',
          message: 'New risk assigned.',
          isRead: false,
          link: '/risks/r-1',
          createdAt: nowIso,
        },
        {
          id: 'n-old',
          title: 'Archive Alert',
          message: 'Previous release completed.',
          isRead: true,
          link: '/milestones/m-1',
          createdAt: '2025-01-10T10:00:00.000Z',
        },
      ],
      unreadCount: 1,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Notification Center' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Earlier' })).toBeInTheDocument();
    expect(screen.getByText('Today Alert')).toBeInTheDocument();
    expect(screen.getByText('Archive Alert')).toBeInTheDocument();
  });

  it('renders structured Project Workspace tabs for MANAGER and hides Timesheets tab from EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1');

    projectService.getProjectById.mockResolvedValue({
      id: 'proj-1',
      name: 'Enterprise Core',
      description: 'Unified workspace',
      status: 'active',
      owner: managerUser,
      members: [employeeUser],
      startDate: '2026-12-01T00:00:00.000Z',
      dueDate: '2026-12-30T00:00:00.000Z',
    });
    taskService.listProjectTasks.mockResolvedValue({
      tasks: [
        { id: 't-1', title: 'Setup OAuth', status: 'done', priority: 'high', assignee: employeeUser },
        { id: 't-2', title: 'Deploy Gateway', status: 'in-progress', priority: 'medium' },
      ],
    });
    issueService.listProjectIssues.mockResolvedValue({
      issues: [{ id: 'i-1', title: 'CORS warning', type: 'bug', severity: 'low', status: 'open', reporter: employeeUser }],
    });
    milestoneService.listProjectMilestones.mockResolvedValue({ milestones: [] });
    riskService.listProjectRisks.mockResolvedValue({ risks: [] });
    documentService.listProjectDocuments.mockResolvedValue({ documents: [] });
    timesheetService.listManagerTimesheets.mockResolvedValue({ timesheets: [] });
    dashboardService.getDashboardActivity.mockResolvedValue([]);

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Enterprise Core' })).toBeInTheDocument();
    });

    expect(screen.getByRole('tab', { name: /Timesheets/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Tasks/i }));
    expect(screen.getByText('Setup OAuth')).toBeInTheDocument();
    expect(screen.getByText('Deploy Gateway')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Issues/i }));
    expect(screen.getByText('CORS warning')).toBeInTheDocument();

    unmount();

    // Verify EMPLOYEE does not see Manager Timesheets tab
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Enterprise Core' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('tab', { name: /Timesheets/i })).not.toBeInTheDocument();
  });

  it('renders Employee Dashboard running timer and Profile working-hour summary', async () => {
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    window.history.pushState({}, '', '/dashboard');

    dashboardService.getAllDashboardData.mockResolvedValue({
      overview: {
        totalProjects: 1,
        activeProjects: 1,
        completedProjects: 0,
        totalTasks: 2,
        completedTasks: 1,
        pendingTasks: 1,
        inProgressTasks: 1,
        totalIssues: 0,
        openIssues: 0,
        criticalIssues: 0,
        taskCompletionPercentage: 50,
      },
      projectsData: { projectsByStatus: { active: 1 }, projects: [] },
      tasksData: { tasksByStatus: {}, tasksByPriority: {}, overdueTasks: [], dueSoonTasks: [] },
      issuesData: { issuesBySeverity: {}, resolutionSummary: { resolved: 0, unresolved: 0 }, criticalAndHighIssues: [] },
      activities: [],
    });
    dashboardService.getEmployeeDashboard.mockResolvedValue({
      metrics: {
        assignedTasksCount: 1,
        unreadNotificationsCount: 0,
        todayLoggedHours: 3.5,
        weeklyLoggedHours: 18,
        timesheetSubmissionStatus: 'draft',
      },
      myAssignedTasks: [
        { id: 't-1', title: 'Write unit tests', status: 'in-progress', priority: 'high', project: { id: 'p-1', name: 'Core' } },
      ],
      assignedMilestones: [],
      personalOpenBlockers: [],
      overdueTasks: [],
      tasksDueSoon: [],
    });
    timesheetService.getMyTimesheet.mockResolvedValue({
      runningTimer: {
        id: 'entry-run',
        description: 'Profiling API queries',
        startTime: new Date(Date.now() - 65000).toISOString(),
      },
      timesheet: { id: 'ts-1', weekStartDate: '2026-12-14T00:00:00.000Z', totalMinutes: 1080, status: 'draft' },
      weeklyTotalMinutes: 1080,
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Timer running')).toBeInTheDocument();
    });
    expect(screen.getByText('Profiling API queries')).toBeInTheDocument();
    expect(screen.getByText('My Assigned Tasks')).toBeInTheDocument();
    expect(screen.getByText('Write unit tests')).toBeInTheDocument();

    unmount();

    // Employee profile page working-hour summary
    window.history.pushState({}, '', '/employees/emp-1');
    employeeService.getEmployeeProfile.mockResolvedValue({
      employee: employeeUser,
      workload: { openTasksCount: 2, completedTasksCount: 5, openIssuesCount: 0 },
      assignedProjects: [],
    });
    organizationService.listDepartments.mockResolvedValue([]);
    organizationService.listTeams.mockResolvedValue([]);
    dashboardService.getDashboardActivity.mockResolvedValue([]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Working-Hour Summary & Timesheets')).toBeInTheDocument();
    });
    expect(screen.getByText('18h logged')).toBeInTheDocument();
  });

  it('supports column sorting in reusable DataTable', async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        ariaLabel="Sortable sample table"
        columns={[
          { key: 'name', label: 'Name', sortable: true },
          { key: 'hours', label: 'Hours', sortable: true },
        ]}
        rows={[
          { id: '1', name: 'Zeta', hours: 10 },
          { id: '2', name: 'Alpha', hours: 30 },
        ]}
      />
    );

    const rowsBefore = screen.getAllByRole('row');
    expect(rowsBefore[1]).toHaveTextContent('Zeta');

    await user.click(screen.getByRole('button', { name: 'Name' }));
    const rowsAsc = screen.getAllByRole('row');
    expect(rowsAsc[1]).toHaveTextContent('Alpha');

    await user.click(screen.getByRole('button', { name: 'Name' }));
    const rowsDesc = screen.getAllByRole('row');
    expect(rowsDesc[1]).toHaveTextContent('Zeta');
  });
});
