import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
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
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  addProjectMember: vi.fn(),
  removeProjectMember: vi.fn(),
}));

vi.mock('../services/taskService', () => ({
  listProjectTasks: vi.fn(),
  createTask: vi.fn(),
  getTaskById: vi.fn(),
  updateTask: vi.fn(),
  updateTaskStatus: vi.fn(),
  assignTask: vi.fn(),
  deleteTask: vi.fn(),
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

const sampleTasks = [
  {
    id: 'task-1',
    title: 'Design Task Schema',
    description: 'Create Mongoose indexes',
    status: 'todo',
    priority: 'high',
    assignee: memberUser,
    createdBy: ownerUser,
    dueDate: '2026-12-24T00:00:00.000Z',
  },
  {
    id: 'task-2',
    title: 'Build Kanban UI',
    description: 'Implement 4 status columns',
    status: 'in-progress',
    priority: 'urgent',
    assignee: ownerUser,
    createdBy: ownerUser,
    dueDate: null,
  },
];

describe('Frontend Task Management Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(ownerUser);
    projectService.listProjects.mockResolvedValue({
      projects: [sampleProject],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders Kanban columns and task cards with title, priority, assignee, and due date', async () => {
    window.history.pushState({}, '', '/projects/proj-1/tasks');
    taskService.listProjectTasks.mockResolvedValue({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });

    const todoColumn = screen.getByRole('region', { name: 'To Do column' });
    const inProgressColumn = screen.getByRole('region', { name: 'In Progress column' });
    expect(screen.getByRole('region', { name: 'In Review column' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Done column' })).toBeInTheDocument();

    expect(within(todoColumn).getByText('Design Task Schema')).toBeInTheDocument();
    expect(within(todoColumn).getByText('High')).toBeInTheDocument();
    expect(within(todoColumn).getByText('Member Dev')).toBeInTheDocument();
    expect(within(todoColumn).getByText('Dec 24, 2026')).toBeInTheDocument();

    expect(within(inProgressColumn).getByText('Build Kanban UI')).toBeInTheDocument();
    expect(within(inProgressColumn).getByText('Urgent')).toBeInTheDocument();
  });

  it('validates and submits the task creation form', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/tasks');
    taskService.listProjectTasks.mockResolvedValue({
      tasks: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });
    taskService.createTask.mockResolvedValue(sampleTasks[0]);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New Task' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'New Task' }));
    await user.click(screen.getByRole('button', { name: 'Create task' }));

    expect(screen.getByText('Task title is required')).toBeInTheDocument();
    expect(taskService.createTask).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Task title'), 'Design Task Schema');
    await user.selectOptions(screen.getByLabelText('Priority'), 'high');
    await user.selectOptions(screen.getByLabelText('Assignee'), 'user-member');
    await user.click(screen.getByRole('button', { name: 'Create task' }));

    await waitFor(() => {
      expect(taskService.createTask).toHaveBeenCalledWith('proj-1', {
        title: 'Design Task Schema',
        description: '',
        status: 'todo',
        priority: 'high',
        assignee: 'user-member',
        dueDate: null,
      });
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });
  });

  it('filters tasks by status and priority', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/tasks');
    taskService.listProjectTasks.mockResolvedValue({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Filter tasks by status'), 'in-progress');
    await waitFor(() => {
      expect(taskService.listProjectTasks).toHaveBeenLastCalledWith(
        'proj-1',
        expect.objectContaining({ status: 'in-progress' })
      );
    });

    await user.selectOptions(screen.getByLabelText('Filter tasks by priority'), 'urgent');
    await waitFor(() => {
      expect(taskService.listProjectTasks).toHaveBeenLastCalledWith(
        'proj-1',
        expect.objectContaining({ status: 'in-progress', priority: 'urgent' })
      );
    });
  });

  it('updates task status and assignee via API', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/tasks');
    taskService.listProjectTasks.mockResolvedValue({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });
    taskService.updateTaskStatus.mockResolvedValue({
      ...sampleTasks[0],
      status: 'in-review',
    });
    taskService.assignTask.mockResolvedValue({
      ...sampleTasks[0],
      status: 'in-review',
      assignee: ownerUser,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText('Status for Design Task Schema'), 'in-review');

    await waitFor(() => {
      expect(taskService.updateTaskStatus).toHaveBeenCalledWith('task-1', 'in-review');
      const reviewColumn = screen.getByRole('region', { name: 'In Review column' });
      expect(within(reviewColumn).getByText('Design Task Schema')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Design Task Schema' }));
    await user.selectOptions(screen.getByLabelText('Assignee'), 'user-owner');

    await waitFor(() => {
      expect(taskService.assignTask).toHaveBeenCalledWith('task-1', 'user-owner');
    });
  });

  it('displays loading state and error state with retry', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/projects/proj-1/tasks');

    let resolveInitial;
    taskService.listProjectTasks.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitial = resolve;
        })
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Loading tasks...')).toBeInTheDocument();
    });

    resolveInitial({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });

    await waitFor(() => {
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });

    taskService.listProjectTasks.mockRejectedValueOnce(new Error('Failed to fetch tasks'));
    taskService.listProjectTasks.mockResolvedValueOnce({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });

    await user.selectOptions(screen.getByLabelText('Filter tasks by status'), 'done');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Failed to fetch tasks');
    });

    await user.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Design Task Schema')).toBeInTheDocument();
    });
  });

  it('allows project-member EMPLOYEE to create self-tracked tasks without assigning to other employees', async () => {
    const user = userEvent.setup();
    authService.fetchCurrentUser.mockResolvedValue(memberUser);
    window.history.pushState({}, '', '/projects/proj-1/tasks');

    taskService.listProjectTasks.mockResolvedValue({
      tasks: sampleTasks,
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
    });
    taskService.createTask.mockResolvedValue({
      id: 'task-3',
      title: 'Document API contracts',
      status: 'todo',
      priority: 'medium',
      assignee: memberUser,
      createdBy: memberUser,
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New Task' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'New Task' }));
    const dialog = screen.getByRole('dialog');
    const assigneeSelect = within(dialog).getByLabelText(/Assignee/i);
    const optionTexts = Array.from(assigneeSelect.options).map((o) => o.textContent);
    expect(optionTexts).toContain('Unassigned');
    expect(optionTexts).toContain('Assign to me (Member Dev)');
    expect(optionTexts).not.toContain('Owner Dev');

    await user.type(within(dialog).getByLabelText('Task title'), 'Document API contracts');
    await user.selectOptions(assigneeSelect, 'user-member');
    await user.click(within(dialog).getByRole('button', { name: 'Create task' }));

    await waitFor(() => {
      expect(taskService.createTask).toHaveBeenCalledWith('proj-1', {
        title: 'Document API contracts',
        description: '',
        status: 'todo',
        priority: 'medium',
        assignee: 'user-member',
        dueDate: null,
      });
    });
  });
});
