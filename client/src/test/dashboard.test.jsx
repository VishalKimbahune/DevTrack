import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as dashboardService from '../services/dashboardService';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
  };
});

vi.mock('../services/dashboardService', () => ({
  getDashboardOverview: vi.fn(),
  getDashboardProjects: vi.fn(),
  getDashboardTasks: vi.fn(),
  getDashboardIssues: vi.fn(),
  getDashboardActivity: vi.fn(),
  getAllDashboardData: vi.fn(),
}));

const mockUser = {
  id: 'user-1',
  name: 'Ada Lovelace',
  email: 'ada@devtrack.test',
  role: 'user',
};

const populatedDashboard = {
  overview: {
    totalProjects: 3,
    activeProjects: 2,
    completedProjects: 1,
    totalTasks: 10,
    completedTasks: 6,
    pendingTasks: 4,
    inProgressTasks: 2,
    totalIssues: 5,
    openIssues: 2,
    criticalIssues: 1,
    taskCompletionPercentage: 60,
  },
  projectsData: {
    projectsByStatus: { planning: 0, active: 2, 'on-hold': 0, completed: 1 },
    projects: [
      {
        id: 'proj-1',
        name: 'Core Platform',
        status: 'active',
        totalTasks: 5,
        completedTasks: 3,
        pendingTasks: 2,
        progressPercentage: 60,
      },
    ],
  },
  tasksData: {
    tasksByStatus: { todo: 2, 'in-progress': 2, 'in-review': 0, done: 6 },
    tasksByPriority: { low: 1, medium: 5, high: 3, urgent: 1 },
    overdueTasks: [
      {
        id: 'task-1',
        title: 'Patch rate limiter',
        priority: 'high',
        dueDate: '2026-12-10T00:00:00.000Z',
        project: { id: 'proj-1', name: 'Core Platform' },
        assignee: { id: 'user-1', name: 'Ada Lovelace' },
      },
    ],
    dueSoonTasks: [
      {
        id: 'task-2',
        title: 'Finalize QA checklist',
        priority: 'medium',
        dueDate: '2026-12-21T00:00:00.000Z',
        project: { id: 'proj-1', name: 'Core Platform' },
        assignee: { id: 'user-1', name: 'Ada Lovelace' },
      },
    ],
    assignedToMe: [],
    recentlyCompleted: [],
  },
  issuesData: {
    issuesBySeverity: { low: 1, medium: 2, high: 1, critical: 1 },
    issuesByStatus: { open: 1, 'in-progress': 1, resolved: 2, closed: 1 },
    resolutionSummary: { resolved: 3, unresolved: 2 },
    criticalAndHighIssues: [
      {
        id: 'issue-1',
        title: 'Session refresh race condition',
        severity: 'critical',
        status: 'open',
        project: { id: 'proj-1', name: 'Core Platform' },
      },
    ],
    recentlyReported: [],
  },
  activities: [
    {
      id: 'act-1',
      entityType: 'task',
      action: 'TASK_COMPLETED',
      description: 'Completed task "Configure JWT middleware"',
      createdAt: '2026-12-17T00:00:00.000Z',
      project: { id: 'proj-1', name: 'Core Platform' },
      user: { id: 'user-1', name: 'Ada Lovelace' },
    },
  ],
};

const emptyDashboard = {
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
  projectsData: {
    projectsByStatus: { planning: 0, active: 0, 'on-hold': 0, completed: 0 },
    projects: [],
  },
  tasksData: {
    tasksByStatus: { todo: 0, 'in-progress': 0, 'in-review': 0, done: 0 },
    tasksByPriority: { low: 0, medium: 0, high: 0, urgent: 0 },
    overdueTasks: [],
    dueSoonTasks: [],
    assignedToMe: [],
    recentlyCompleted: [],
  },
  issuesData: {
    issuesBySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
    issuesByStatus: { open: 0, 'in-progress': 0, resolved: 0, closed: 0 },
    resolutionSummary: { resolved: 0, unresolved: 0 },
    criticalAndHighIssues: [],
    recentlyReported: [],
  },
  activities: [],
};

describe('Frontend Dashboard & Analytics Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(mockUser);
    window.history.pushState({}, '', '/dashboard');
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders welcome header, stat cards, project progress, charts, issue summary, deadlines, and activity', async () => {
    dashboardService.getAllDashboardData.mockResolvedValue(populatedDashboard);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Total Projects')).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Welcome back, Ada Lovelace' })).toBeInTheDocument();
    expect(screen.getByText('Task Completion')).toBeInTheDocument();
    expect(screen.getByText('6 of 10 tasks done')).toBeInTheDocument();
    expect(screen.getAllByText('60%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Pending Tasks')).toBeInTheDocument();
    expect(screen.getByText('Open Issues')).toBeInTheDocument();

    // Project progress
    expect(screen.getByRole('progressbar', { name: 'Core Platform progress' })).toHaveAttribute(
      'aria-valuenow',
      '60'
    );
    expect(screen.getByText('3 completed / 2 pending')).toBeInTheDocument();

    // Charts & Issue summary
    expect(screen.getByRole('region', { name: 'Task distribution chart' })).toBeInTheDocument();
    expect(screen.getByText('2 unresolved / 3 resolved')).toBeInTheDocument();
    expect(screen.getByText('Session refresh race condition')).toBeInTheDocument();

    // Deadlines & Activity
    expect(screen.getByText('Patch rate limiter')).toBeInTheDocument();
    expect(screen.getByText('Finalize QA checklist')).toBeInTheDocument();
    expect(screen.getByText('Completed task "Configure JWT middleware"')).toBeInTheDocument();
  });

  it('renders loading skeletons, empty states, and handles API error with retry', async () => {
    const user = userEvent.setup();

    let resolveInitial;
    dashboardService.getAllDashboardData.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitial = resolve;
        })
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('Loading dashboard')).toBeInTheDocument();
    });

    resolveInitial(emptyDashboard);

    await waitFor(() => {
      expect(screen.getByText('No projects to track yet')).toBeInTheDocument();
    });
    expect(screen.getByText('No open critical or high-severity issues.')).toBeInTheDocument();
    expect(screen.getByText('No overdue tasks right now.')).toBeInTheDocument();
    expect(screen.getByText('No recent activity')).toBeInTheDocument();

    // Trigger error on refresh and recover via Retry
    dashboardService.getAllDashboardData.mockRejectedValueOnce(new Error('Analytics unavailable'));
    dashboardService.getAllDashboardData.mockResolvedValueOnce(populatedDashboard);

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Analytics unavailable');
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Session refresh race condition')).toBeInTheDocument();
    });
  });
});
