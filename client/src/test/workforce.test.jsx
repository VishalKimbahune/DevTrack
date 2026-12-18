import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as auditService from '../services/auditService';
import * as authService from '../services/authService';
import * as dashboardService from '../services/dashboardService';
import * as employeeService from '../services/employeeService';
import * as notificationService from '../services/notificationService';
import * as organizationService from '../services/organizationService';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
    activateAccount: vi.fn(),
  };
});

vi.mock('../services/employeeService', () => ({
  listEmployees: vi.fn(),
  getEmployeeProfile: vi.fn(),
  inviteEmployee: vi.fn(),
  updateEmployee: vi.fn(),
  updateEmployeeStatus: vi.fn(),
  updateEmployeeRole: vi.fn(),
}));

vi.mock('../services/organizationService', () => ({
  listDepartments: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  listTeams: vi.fn(),
  createTeam: vi.fn(),
  addTeamMember: vi.fn(),
  removeTeamMember: vi.fn(),
}));

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

vi.mock('../services/auditService', () => ({
  listAuditLogs: vi.fn(),
}));

vi.mock('../services/dashboardService', () => ({
  getAllDashboardData: vi.fn(),
  getManagerDashboard: vi.fn(),
  getEmployeeDashboard: vi.fn(),
  getDashboardActivity: vi.fn(),
}));

const managerUser = {
  id: 'mgr-1',
  employeeId: 'EMP-0001',
  name: 'Grace Hopper',
  email: 'grace@devtrack.test',
  role: 'MANAGER',
  designation: 'VP Engineering',
  employmentStatus: 'active',
  accountStatus: 'active',
  skills: ['Architecture'],
};

const employeeUser = {
  id: 'emp-1',
  employeeId: 'EMP-0002',
  name: 'Ada Lovelace',
  email: 'ada@devtrack.test',
  role: 'EMPLOYEE',
  designation: 'Backend Engineer',
  department: { id: 'dept-1', name: 'Engineering' },
  team: { id: 'team-1', name: 'Platform API' },
  employmentStatus: 'active',
  accountStatus: 'active',
  skills: ['Node.js', 'MongoDB'],
  phoneNumber: '+1-555-0100',
  joiningDate: '2026-01-15T00:00:00.000Z',
};

const sampleDept = {
  id: 'dept-1',
  name: 'Engineering',
  description: 'Core product engineering department',
  head: managerUser,
  teamCount: 1,
  employeeCount: 2,
  status: 'active',
};

const sampleTeam = {
  id: 'team-1',
  name: 'Platform API',
  description: 'API and authorization services',
  department: { id: 'dept-1', name: 'Engineering' },
  lead: managerUser,
  members: [employeeUser],
};

describe('Frontend Workforce, RBAC, Organization & Notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(managerUser);
    organizationService.listDepartments.mockResolvedValue([sampleDept]);
    organizationService.listTeams.mockResolvedValue([sampleTeam]);
    notificationService.listNotifications.mockResolvedValue({
      notifications: [],
      unreadCount: 0,
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders employee directory, filters by search, lets MANAGER invite, and hides Invite from EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/employees');

    employeeService.listEmployees.mockResolvedValue({
      employees: [employeeUser],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    employeeService.inviteEmployee.mockResolvedValue({
      employee: {
        id: 'emp-2',
        name: 'Linus Torvalds',
        email: 'linus@devtrack.test',
        role: 'EMPLOYEE',
      },
      invitation: {
        activationToken: 'tok-xyz-123',
      },
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText('Search employees'), 'EMP-0002');
    await waitFor(() => {
      expect(employeeService.listEmployees).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'EMP-0002', page: 1 })
      );
    });

    await user.click(screen.getByRole('button', { name: 'Invite Employee' }));
    await user.type(screen.getByLabelText('Full name'), 'Linus Torvalds');
    await user.type(screen.getByLabelText('Work email'), 'linus@devtrack.test');
    await user.type(screen.getByLabelText('Designation'), 'Systems Engineer');
    await user.click(screen.getByRole('button', { name: 'Send invite' }));

    await waitFor(() => {
      expect(employeeService.inviteEmployee).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Linus Torvalds',
          email: 'linus@devtrack.test',
          role: 'EMPLOYEE',
          designation: 'Systems Engineer',
        })
      );
      expect(screen.getByText(/\/activate\?token=tok-xyz-123/)).toBeInTheDocument();
    });

    unmount();

    // Render as EMPLOYEE
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Invite Employee' })).not.toBeInTheDocument();
  });

  it('renders employee profile workload and supports self contact and skills updates', async () => {
    const user = userEvent.setup();
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    window.history.pushState({}, '', '/employees/emp-1');

    employeeService.getEmployeeProfile.mockResolvedValue({
      employee: employeeUser,
      workload: { openTasksCount: 4, completedTasksCount: 7, openIssuesCount: 1 },
      assignedProjects: [{ id: 'proj-1', name: 'Core Platform', status: 'active' }],
    });
    employeeService.updateEmployee.mockResolvedValue({
      ...employeeUser,
      phoneNumber: '+1-555-0199',
      skills: ['Node.js', 'MongoDB', 'Security'],
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument();
    });

    expect(screen.getByText('Workload & Projects')).toBeInTheDocument();
    expect(screen.getByText('Core Platform')).toBeInTheDocument();
    expect(screen.getByText('Update Contact & Skills')).toBeInTheDocument();

    const phoneInput = screen.getByLabelText('Phone number');
    await user.clear(phoneInput);
    await user.type(phoneInput, '+1-555-0199');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(employeeService.updateEmployee).toHaveBeenCalledWith('emp-1', {
        phoneNumber: '+1-555-0199',
        skills: ['Node.js', 'MongoDB'],
      });
    });
  });

  it('renders departments and teams, lets MANAGER create a department, and hides manager actions from EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/teams');

    employeeService.listEmployees.mockResolvedValue({
      employees: [managerUser, employeeUser],
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });
    organizationService.createDepartment.mockResolvedValue({
      id: 'dept-2',
      name: 'Quality Assurance',
      description: 'Verification and test engineering',
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Departments' })).toBeInTheDocument();
    });
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('Platform API')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New Department' }));
    await user.type(screen.getByLabelText('Name'), 'Quality Assurance');
    await user.type(screen.getByLabelText('Description'), 'Verification and test engineering');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(organizationService.createDepartment).toHaveBeenCalledWith({
        name: 'Quality Assurance',
        description: 'Verification and test engineering',
        head: null,
        status: 'active',
      });
    });

    unmount();

    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Engineering')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'New Department' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New Team' })).not.toBeInTheDocument();
  });

  it('renders notification center and marks single or all notifications as read', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/notifications');

    notificationService.listNotifications.mockResolvedValue({
      notifications: [
        {
          id: 'notif-1',
          title: 'Task assigned to you',
          message: 'Build RBAC middleware in Core Platform.',
          isRead: false,
          link: '/projects/proj-1/tasks',
          createdAt: '2026-12-18T10:00:00.000Z',
        },
        {
          id: 'notif-2',
          title: 'Issue status updated',
          message: 'Bug #42 is now resolved.',
          isRead: false,
          link: '/issues/issue-42',
          createdAt: '2026-12-18T11:00:00.000Z',
        },
      ],
      unreadCount: 2,
    });
    notificationService.markNotificationRead.mockResolvedValue({ id: 'notif-1', isRead: true });
    notificationService.markAllNotificationsRead.mockResolvedValue({ modifiedCount: 1 });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Notification Center' })).toBeInTheDocument();
    });
    expect(screen.getByText('Task assigned to you')).toBeInTheDocument();

    const markButtons = screen.getAllByRole('button', { name: 'Mark as read' });
    await user.click(markButtons[0]);

    await waitFor(() => {
      expect(notificationService.markNotificationRead).toHaveBeenCalledWith('notif-1');
    });

    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => {
      expect(notificationService.markAllNotificationsRead).toHaveBeenCalled();
    });
  });

  it('renders audit logs for MANAGER and blocks EMPLOYEE access to /audit-logs', async () => {
    window.history.pushState({}, '', '/audit-logs');
    auditService.listAuditLogs.mockResolvedValue({
      logs: [
        {
          id: 'log-1',
          action: 'EMPLOYEE_INVITED',
          entityType: 'employee',
          description: 'Invited Ada Lovelace to Engineering',
          createdAt: '2026-12-18T09:00:00.000Z',
          user: { name: 'Grace Hopper', role: 'MANAGER' },
        },
      ],
      pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText('EMPLOYEE_INVITED')).toBeInTheDocument();
    });
    expect(screen.getByText('Invited Ada Lovelace to Engineering')).toBeInTheDocument();

    unmount();

    // EMPLOYEE should be redirected away from /audit-logs by RoleRoute
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    dashboardService.getAllDashboardData.mockResolvedValue({
      overview: {
        totalProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        inProgressTasks: 0,
        totalIssues: 0,
        openIssues: 0,
        criticalIssues: 0,
        taskCompletionPercentage: 0,
      },
      projectsData: { projectsByStatus: {}, projects: [] },
      tasksData: {
        tasksByStatus: {},
        tasksByPriority: {},
        overdueTasks: [],
        dueSoonTasks: [],
      },
      issuesData: {
        issuesBySeverity: {},
        resolutionSummary: { resolved: 0, unresolved: 0 },
        criticalAndHighIssues: [],
      },
      activities: [],
    });
    dashboardService.getEmployeeDashboard.mockResolvedValue({
      metrics: { assignedTasksCount: 0, unreadNotificationsCount: 0 },
    });

    window.history.pushState({}, '', '/audit-logs');
    render(<App />);

    await waitFor(() => {
      expect(screen.queryByText('EMPLOYEE_INVITED')).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('heading', { name: 'Activity & Audit Logs' })).not.toBeInTheDocument();
  });

  it('validates and submits account activation via invitation token', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    window.history.pushState({}, '', '/activate?token=invite-abc');

    authService.activateAccount.mockResolvedValue({
      token: 'jwt-activated',
      user: employeeUser,
    });
    dashboardService.getAllDashboardData.mockResolvedValue({
      overview: { totalProjects: 0, activeProjects: 0, completedProjects: 0, totalTasks: 0, completedTasks: 0, pendingTasks: 0, inProgressTasks: 0, totalIssues: 0, openIssues: 0, criticalIssues: 0, taskCompletionPercentage: 0 },
      projectsData: { projectsByStatus: {}, projects: [] },
      tasksData: { tasksByStatus: {}, tasksByPriority: {}, overdueTasks: [], dueSoonTasks: [] },
      issuesData: { issuesBySeverity: {}, resolutionSummary: { resolved: 0, unresolved: 0 }, criticalAndHighIssues: [] },
      activities: [],
    });
    dashboardService.getEmployeeDashboard.mockResolvedValue({
      metrics: { assignedTasksCount: 0, unreadNotificationsCount: 0 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Activate your DevTrack account' })).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Invitation token')).toHaveValue('invite-abc');

    await user.type(screen.getByLabelText('New password'), 'StrongPass!1');
    await user.type(screen.getByLabelText('Confirm password'), 'Mismatch');
    await user.click(screen.getByRole('button', { name: 'Activate account' }));

    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(authService.activateAccount).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Confirm password'));
    await user.type(screen.getByLabelText('Confirm password'), 'StrongPass!1');
    await user.click(screen.getByRole('button', { name: 'Activate account' }));

    await waitFor(() => {
      expect(authService.activateAccount).toHaveBeenCalledWith({
        token: 'invite-abc',
        password: 'StrongPass!1',
      });
    });
  });

  it('displays error state with retry and empty state on Teams & Departments page', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/teams');

    organizationService.listDepartments.mockRejectedValueOnce(new Error('Org service down'));
    organizationService.listDepartments.mockResolvedValueOnce([]);
    organizationService.listTeams.mockResolvedValue([]);
    employeeService.listEmployees.mockResolvedValue({
      employees: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Org service down');
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('No departments configured yet.')).toBeInTheDocument();
    });
    expect(screen.getByText('No teams created yet.')).toBeInTheDocument();
  });
});
