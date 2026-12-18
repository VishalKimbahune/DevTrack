import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as employeeService from '../services/employeeService';
import * as notificationService from '../services/notificationService';
import * as organizationService from '../services/organizationService';
import * as projectService from '../services/projectService';
import * as taskService from '../services/taskService';
import * as timesheetService from '../services/timesheetService';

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

vi.mock('../services/employeeService', () => ({
  listEmployees: vi.fn(),
}));

vi.mock('../services/organizationService', () => ({
  listDepartments: vi.fn(),
}));

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
}));

vi.mock('../services/timesheetService', () => ({
  getMyTimesheet: vi.fn(),
  createTimeEntry: vi.fn(),
  updateTimeEntry: vi.fn(),
  deleteTimeEntry: vi.fn(),
  submitTimesheet: vi.fn(),
  listManagerTimesheets: vi.fn(),
  approveTimesheet: vi.fn(),
  rejectTimesheet: vi.fn(),
}));

const employeeUser = {
  id: 'emp-1',
  name: 'Ada Employee',
  email: 'ada@devtrack.test',
  role: 'EMPLOYEE',
};

const managerUser = {
  id: 'mgr-1',
  name: 'Grace Manager',
  email: 'grace@devtrack.test',
  role: 'MANAGER',
};

describe('Module A: Frontend Timesheets Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    notificationService.listNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    projectService.listProjects.mockResolvedValue({
      projects: [{ id: 'proj-1', name: 'Timesheet Core', status: 'active' }],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    taskService.listProjectTasks.mockResolvedValue({
      tasks: [{ id: 'task-1', title: 'Build timer UI' }],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('logs manual time entry, submits weekly sheet, and hides Team Approvals tab from EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/timesheets');

    timesheetService.getMyTimesheet
      .mockResolvedValueOnce({
        timesheet: {
          id: null,
          weekStartDate: '2026-12-14T00:00:00.000Z',
          status: 'draft',
          totalMinutes: 0,
          entries: [],
        },
        dailyTotals: {},
        runningEntry: null,
        summary: { todayMinutes: 0, weeklyMinutes: 0 },
      })
      .mockResolvedValue({
        timesheet: {
          id: 'ts-1',
          weekStartDate: '2026-12-14T00:00:00.000Z',
          status: 'draft',
          totalMinutes: 90,
          entries: [
            {
              id: 'entry-1',
              project: { id: 'proj-1', name: 'Timesheet Core' },
              task: { id: 'task-1', title: 'Build timer UI' },
              description: 'Implemented manual entry modal',
              date: '2026-12-16T00:00:00.000Z',
              durationMinutes: 90,
              billable: true,
              status: 'draft',
            },
          ],
        },
        dailyTotals: { '2026-12-16': 90 },
        runningEntry: null,
        summary: { todayMinutes: 90, weeklyMinutes: 90 },
      });

    timesheetService.createTimeEntry.mockResolvedValue({ id: 'entry-1' });
    timesheetService.submitTimesheet.mockResolvedValue({ id: 'ts-1', status: 'submitted' });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('No time entries this week')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Team Approvals' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Log Time' }));
    await user.type(screen.getByLabelText('Description'), 'Implemented manual entry modal');
    const minsInput = screen.getByLabelText('Duration (minutes)');
    await user.clear(minsInput);
    await user.type(minsInput, '90');
    await user.click(screen.getByRole('button', { name: 'Save entry' }));

    await waitFor(() => {
      expect(timesheetService.createTimeEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'manual',
          project: 'proj-1',
          description: 'Implemented manual entry modal',
          durationMinutes: 90,
        })
      );
    });

    await waitFor(() => {
      expect(screen.getByText('Implemented manual entry modal')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Submit Week' }));
    await waitFor(() => {
      expect(timesheetService.submitTimesheet).toHaveBeenCalled();
    });
  });

  it('allows MANAGER to view Team Approvals and approve or reject submitted timesheets', async () => {
    const user = userEvent.setup();
    authService.fetchCurrentUser.mockResolvedValue(managerUser);
    employeeService.listEmployees.mockResolvedValue({ employees: [employeeUser] });
    organizationService.listDepartments.mockResolvedValue([]);
    window.history.pushState({}, '', '/timesheets');

    timesheetService.getMyTimesheet.mockResolvedValue({
      timesheet: { id: null, status: 'draft', totalMinutes: 0, entries: [] },
      dailyTotals: {},
      runningEntry: null,
      summary: { todayMinutes: 0, weeklyMinutes: 0 },
    });
    timesheetService.listManagerTimesheets.mockResolvedValue({
      timesheets: [
        {
          id: 'ts-submitted',
          employee: employeeUser,
          weekStartDate: '2026-12-14T00:00:00.000Z',
          status: 'submitted',
          totalMinutes: 240,
          entries: [{ id: 'e-1' }],
        },
      ],
      summary: { pendingApprovalsCount: 1, submittedHours: 4, approvedHours: 12 },
      teamWorkload: [],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    timesheetService.approveTimesheet.mockResolvedValue({ id: 'ts-submitted', status: 'approved' });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Team Approvals' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Team Approvals' }));

    await waitFor(() => {
      expect(screen.getAllByText('Ada Employee').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('12h')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(timesheetService.approveTimesheet).toHaveBeenCalledWith('ts-submitted');
    });
  });
});
