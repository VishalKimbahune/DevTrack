import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as issueService from '../services/issueService';
import * as projectService from '../services/projectService';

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
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  addProjectMember: vi.fn(),
  removeProjectMember: vi.fn(),
}));

vi.mock('../services/issueService', () => ({
  listProjectIssues: vi.fn(),
  createIssue: vi.fn(),
  getIssueById: vi.fn(),
  updateIssue: vi.fn(),
  updateIssueStatus: vi.fn(),
  assignIssue: vi.fn(),
  deleteIssue: vi.fn(),
  listIssueComments: vi.fn(),
  addIssueComment: vi.fn(),
}));

const ownerUser = {
  id: 'user-owner',
  name: 'Owner Dev',
  email: 'owner@devtrack.test',
  role: 'MANAGER',
};

const memberUser = {
  id: 'user-member',
  name: 'Member Dev',
  email: 'member@devtrack.test',
  role: 'EMPLOYEE',
};

const sampleProject = {
  id: 'proj-1',
  name: 'DevTrack Core',
  status: 'active',
  owner: ownerUser,
  members: [memberUser],
};

const sampleIssue = {
  id: 'issue-1',
  title: 'Auth token expiry loop',
  description: '401 interceptor triggers multiple logout events.',
  type: 'bug',
  severity: 'critical',
  status: 'open',
  project: { id: 'proj-1', name: 'DevTrack Core', status: 'active' },
  reporter: memberUser,
  assignee: ownerUser,
  createdAt: '2026-12-10T00:00:00.000Z',
  dueDate: '2026-12-28T00:00:00.000Z',
};

const sampleComments = [
  {
    id: 'comment-1',
    content: 'Reproduced locally on Vite dev server.',
    author: memberUser,
    createdAt: '2026-12-11T00:00:00.000Z',
  },
];

describe('Frontend Issue Tracking Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(ownerUser);
    projectService.listProjects.mockResolvedValue({
      projects: [sampleProject],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    projectService.getProjectById.mockResolvedValue(sampleProject);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders issue listing with type, severity, and status badges and applies filters', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/issues');

    issueService.listProjectIssues.mockResolvedValue({
      issues: [sampleIssue],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Auth token expiry loop')).toBeInTheDocument();
    });

    const issueCard = screen.getByRole('link', { name: /Auth token expiry loop/i });
    expect(within(issueCard).getByText('Bug')).toBeInTheDocument();
    expect(within(issueCard).getByText('Critical')).toBeInTheDocument();
    expect(within(issueCard).getByText('Open')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter issues by severity'), 'critical');
    await waitFor(() => {
      expect(issueService.listProjectIssues).toHaveBeenLastCalledWith(
        'proj-1',
        expect.objectContaining({ severity: 'critical', page: 1 })
      );
    });

    await user.selectOptions(screen.getByLabelText('Filter issues by status'), 'open');
    await waitFor(() => {
      expect(issueService.listProjectIssues).toHaveBeenLastCalledWith(
        'proj-1',
        expect.objectContaining({ severity: 'critical', status: 'open', page: 1 })
      );
    });
  });

  it('validates and submits the create issue modal form', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/issues');

    issueService.listProjectIssues.mockResolvedValue({
      issues: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
    });
    issueService.createIssue.mockResolvedValue(sampleIssue);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('No issues reported')).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('button', { name: 'Report Issue' })[0]);
    await user.click(screen.getByRole('button', { name: 'Submit issue' }));

    expect(screen.getByText('Issue title is required')).toBeInTheDocument();
    expect(screen.getByText('Issue description is required')).toBeInTheDocument();
    expect(issueService.createIssue).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Issue title'), 'Auth token expiry loop');
    await user.type(
      screen.getByLabelText('Description'),
      '401 interceptor triggers multiple logout events.'
    );
    await user.selectOptions(screen.getByLabelText('Severity'), 'critical');
    await user.click(screen.getByRole('button', { name: 'Submit issue' }));

    await waitFor(() => {
      expect(issueService.createIssue).toHaveBeenCalledWith('proj-1', {
        title: 'Auth token expiry loop',
        description: '401 interceptor triggers multiple logout events.',
        type: 'bug',
        severity: 'critical',
        status: 'open',
        assignee: null,
        dueDate: null,
      });
    });
  });

  it('renders issue details and supports comment validation and submission', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/issues/issue-1');

    issueService.getIssueById.mockResolvedValue(sampleIssue);
    issueService.listIssueComments.mockResolvedValue(sampleComments);
    issueService.addIssueComment.mockResolvedValue({
      id: 'comment-2',
      content: 'Patched interceptor in api.js.',
      author: ownerUser,
      createdAt: '2026-12-12T00:00:00.000Z',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Auth token expiry loop' })).toBeInTheDocument();
    });

    expect(screen.getByText('DevTrack Core')).toBeInTheDocument();
    expect(screen.getAllByText('Member Dev').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Reproduced locally on Vite dev server.')).toBeInTheDocument();

    // Empty comment validation
    await user.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(screen.getByText('Comment cannot be empty')).toBeInTheDocument();
    expect(issueService.addIssueComment).not.toHaveBeenCalled();

    // Submit valid comment
    await user.type(screen.getByLabelText('Add a comment'), 'Patched interceptor in api.js.');
    await user.click(screen.getByRole('button', { name: 'Post comment' }));

    await waitFor(() => {
      expect(issueService.addIssueComment).toHaveBeenCalledWith(
        'issue-1',
        'Patched interceptor in api.js.'
      );
      expect(screen.getByText('Patched interceptor in api.js.')).toBeInTheDocument();
    });
  });

  it('displays loading state and error state with retry on issues page', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/issues');

    let resolveInitial;
    issueService.listProjectIssues.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitial = resolve;
        })
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Loading issues...')).toBeInTheDocument();
    });

    resolveInitial({
      issues: [sampleIssue],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Auth token expiry loop')).toBeInTheDocument();
    });

    issueService.listProjectIssues.mockRejectedValueOnce(new Error('Failed to load issues'));
    issueService.listProjectIssues.mockResolvedValueOnce({
      issues: [sampleIssue],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    await user.selectOptions(screen.getByLabelText('Filter issues by status'), 'resolved');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to load issues');
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Auth token expiry loop')).toBeInTheDocument();
    });
  });
});
