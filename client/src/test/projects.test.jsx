import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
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

const mockOwner = {
  id: 'user-owner',
  name: 'Owner Dev',
  email: 'owner@devtrack.test',
  role: 'MANAGER',
};

const sampleProject = {
  id: 'proj-1',
  name: 'DevTrack API',
  description: 'Core REST backend',
  status: 'active',
  owner: mockOwner,
  members: [
    {
      id: 'user-member',
      name: 'Member Dev',
      email: 'member@devtrack.test',
      role: 'EMPLOYEE',
    },
  ],
  startDate: '2026-12-01T00:00:00.000Z',
  dueDate: '2026-12-20T00:00:00.000Z',
};

describe('Frontend Project Management Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(mockOwner);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders projects list, filters by search/status, and handles pagination', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects');

    projectService.listProjects.mockResolvedValue({
      projects: [sampleProject],
      pagination: { page: 1, limit: 9, total: 12, totalPages: 2 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('DevTrack API')).toBeInTheDocument();
    });

    expect(screen.getByText('2 members')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();

    await user.type(screen.getByLabelText('Search projects'), 'Core');
    await waitFor(() => {
      expect(projectService.listProjects).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'Core', page: 1 })
      );
    });

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'active');
    await waitFor(() => {
      expect(projectService.listProjects).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'Core', status: 'active', page: 1 })
      );
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(projectService.listProjects).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      );
    });
  });

  it('renders error state with retry and empty state when no projects exist', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects');

    projectService.listProjects.mockRejectedValueOnce(new Error('Network error'));
    projectService.listProjects.mockResolvedValueOnce({
      projects: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 1 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Network error');
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });
  });

  it('validates and creates a new project from the modal form', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects');

    projectService.listProjects.mockResolvedValue({
      projects: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 1 },
    });
    projectService.createProject.mockResolvedValue(sampleProject);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('No projects yet')).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('button', { name: 'New Project' })[0]);

    // Trigger client validation
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    expect(screen.getByText('Project name is required')).toBeInTheDocument();
    expect(projectService.createProject).not.toHaveBeenCalled();

    // Check invalid date range
    await user.type(screen.getByLabelText('Project name'), 'New Tracker');
    await user.type(screen.getByLabelText('Start date'), '2026-12-20');
    await user.type(screen.getByLabelText('Due date'), '2026-12-10');
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    expect(screen.getByText('Due date cannot be earlier than start date')).toBeInTheDocument();
    expect(projectService.createProject).not.toHaveBeenCalled();

    // Submit valid dates
    await user.clear(screen.getByLabelText('Due date'));
    await user.type(screen.getByLabelText('Due date'), '2026-12-25');
    await user.click(screen.getByRole('button', { name: 'Create project' }));

    await waitFor(() => {
      expect(projectService.createProject).toHaveBeenCalledWith({
        name: 'New Tracker',
        description: '',
        status: 'planning',
        startDate: '2026-12-20',
        dueDate: '2026-12-25',
      });
    });
  });

  it('displays project details, supports owner edit/member management, and hides owner actions for non-owners', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1');

    projectService.getProjectById.mockResolvedValue(sampleProject);
    projectService.addProjectMember.mockResolvedValue({
      ...sampleProject,
      members: [
        ...sampleProject.members,
        { id: 'user-3', name: 'New Dev', email: 'new@devtrack.test', role: 'EMPLOYEE' },
      ],
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'DevTrack API' })).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Member email address'), 'new@devtrack.test');
    await user.click(screen.getByRole('button', { name: 'Add member' }));

    await waitFor(() => {
      expect(projectService.addProjectMember).toHaveBeenCalledWith('proj-1', {
        email: 'new@devtrack.test',
      });
      expect(screen.getByText('New Dev')).toBeInTheDocument();
    });

    unmount();

    // Re-render as non-owner member
    authService.fetchCurrentUser.mockResolvedValue({
      id: 'user-member',
      name: 'Member Dev',
      email: 'member@devtrack.test',
      role: 'EMPLOYEE',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'DevTrack API' })).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Member email address')).not.toBeInTheDocument();
  });
});
