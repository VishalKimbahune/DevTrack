import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as notificationService from '../services/notificationService';
import * as projectService from '../services/projectService';
import * as riskService from '../services/riskService';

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

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
}));

vi.mock('../services/riskService', () => ({
  listAccessibleRisks: vi.fn(),
  listProjectRisks: vi.fn(),
  createRisk: vi.fn(),
  getRiskById: vi.fn(),
  updateRisk: vi.fn(),
  updateRiskStatus: vi.fn(),
  assignRisk: vi.fn(),
  deleteRisk: vi.fn(),
  listRiskComments: vi.fn(),
  addRiskComment: vi.fn(),
}));

const employeeUser = { id: 'emp-1', name: 'Ada Employee', email: 'ada@devtrack.test', role: 'EMPLOYEE' };

describe('Module C: Frontend Risks & Blockers Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    notificationService.listNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    projectService.listProjects.mockResolvedValue({
      projects: [{ id: 'proj-1', name: 'Ops Core', owner: { id: 'mgr-1', name: 'Grace' }, members: [employeeUser] }],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders risk register, filters by severity/type, and lets project member report a blocker', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/risks');

    riskService.listAccessibleRisks.mockResolvedValue({
      risks: [
        {
          id: 'risk-1',
          title: 'Atlas TLS block',
          description: 'Worker IP needs allowlisting',
          type: 'blocker',
          category: 'operational',
          severity: 'critical',
          status: 'open',
          isOverdue: true,
          project: { id: 'proj-1', name: 'Ops Core' },
          owner: employeeUser,
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    riskService.createRisk.mockResolvedValue({ id: 'risk-2' });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Atlas TLS block')).toBeInTheDocument();
    });
    expect(screen.getByText('Overdue')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by severity'), 'critical');
    await waitFor(() => {
      expect(riskService.listAccessibleRisks).toHaveBeenLastCalledWith(
        expect.objectContaining({ severity: 'critical' })
      );
    });

    await user.click(screen.getByRole('button', { name: 'Report Risk / Blocker' }));
    await user.type(screen.getByLabelText('Title'), 'CI runner quota exhausted');
    await user.type(screen.getByLabelText('Description'), 'Builds queue > 15m');
    await user.click(screen.getByRole('button', { name: 'Submit report' }));

    await waitFor(() => {
      expect(riskService.createRisk).toHaveBeenCalledWith(
        'proj-1',
        expect.objectContaining({
          title: 'CI runner quota exhausted',
          description: 'Builds queue > 15m',
        })
      );
    });
  });

  it('renders risk details, comments, and blocks Delete button for EMPLOYEE', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/risks/risk-1');

    riskService.getRiskById.mockResolvedValue({
      id: 'risk-1',
      title: 'Atlas TLS block',
      description: 'Worker IP needs allowlisting',
      type: 'blocker',
      category: 'operational',
      probability: 'high',
      impact: 'critical',
      severity: 'critical',
      status: 'open',
      project: { id: 'proj-1', name: 'Ops Core' },
      reportedBy: employeeUser,
      owner: employeeUser,
    });
    riskService.listRiskComments.mockResolvedValue([]);
    riskService.addRiskComment.mockResolvedValue({
      id: 'c-1',
      content: 'Submitted firewall request',
      author: employeeUser,
      createdAt: '2026-12-18T10:00:00.000Z',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Atlas TLS block' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Post risk update'), 'Submitted firewall request');
    await user.click(screen.getByRole('button', { name: 'Post Update' }));

    await waitFor(() => {
      expect(riskService.addRiskComment).toHaveBeenCalledWith('risk-1', 'Submitted firewall request');
      expect(screen.getByText('Submitted firewall request')).toBeInTheDocument();
    });
  });
});
