import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as milestoneService from '../services/milestoneService';
import * as notificationService from '../services/notificationService';
import * as projectService from '../services/projectService';
import * as taskService from '../services/taskService';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchCurrentUser: vi.fn(),
  };
});

vi.mock('../services/projectService', () => ({
  listProjects: vi.fn(),
  getProjectById: vi.fn(),
}));

vi.mock('../services/taskService', () => ({
  listProjectTasks: vi.fn(),
}));

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
}));

vi.mock('../services/milestoneService', () => ({
  listAccessibleMilestones: vi.fn(),
  listProjectMilestones: vi.fn(),
  createMilestone: vi.fn(),
  getMilestoneById: vi.fn(),
  updateMilestone: vi.fn(),
  updateMilestoneTasks: vi.fn(),
  deleteMilestone: vi.fn(),
}));

const managerUser = { id: 'mgr-1', name: 'Grace Manager', email: 'grace@devtrack.test', role: 'MANAGER' };
const employeeUser = { id: 'emp-1', name: 'Ada Employee', email: 'ada@devtrack.test', role: 'EMPLOYEE' };

describe('Module B: Frontend Milestones Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(managerUser);
    notificationService.listNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    projectService.listProjects.mockResolvedValue({
      projects: [{ id: 'proj-1', name: 'Core API', owner: managerUser, members: [employeeUser] }],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    taskService.listProjectTasks.mockResolvedValue({
      tasks: [{ id: 'task-1', title: 'Setup DB', status: 'done' }],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders milestones progress cards, allows MANAGER to create, and hides create from EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/milestones');

    milestoneService.listAccessibleMilestones.mockResolvedValue({
      milestones: [
        {
          id: 'ms-1',
          name: 'Beta Release',
          description: 'Deliver Phase 2 milestones',
          status: 'in-progress',
          dueDate: '2026-12-28T00:00:00.000Z',
          project: { id: 'proj-1', name: 'Core API' },
          owner: employeeUser,
          completedTasksCount: 1,
          totalTasksCount: 2,
          progressPercentage: 50,
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    milestoneService.createMilestone.mockResolvedValue({ id: 'ms-2' });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Beta Release')).toBeInTheDocument();
    });
    expect(screen.getByText('1 / 2 tasks done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Beta Release progress' })).toHaveAttribute(
      'aria-valuenow',
      '50'
    );

    await user.click(screen.getByRole('button', { name: 'New Milestone' }));
    await user.type(screen.getByLabelText('Milestone name'), 'GA Launch');
    await user.type(screen.getByLabelText('Due date'), '2026-12-30');
    await user.click(screen.getByRole('button', { name: 'Create milestone' }));

    await waitFor(() => {
      expect(milestoneService.createMilestone).toHaveBeenCalledWith(
        'proj-1',
        expect.objectContaining({
          name: 'GA Launch',
          dueDate: '2026-12-30',
        })
      );
    });

    unmount();

    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Beta Release')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'New Milestone' })).not.toBeInTheDocument();
  });
});
