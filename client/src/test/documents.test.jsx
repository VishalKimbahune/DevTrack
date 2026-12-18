import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';
import * as documentService from '../services/documentService';
import * as issueService from '../services/issueService';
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
}));

vi.mock('../services/taskService', () => ({
  listProjectTasks: vi.fn(),
}));

vi.mock('../services/issueService', () => ({
  listProjectIssues: vi.fn(),
}));

vi.mock('../services/notificationService', () => ({
  listNotifications: vi.fn(),
}));

vi.mock('../services/documentService', () => ({
  listAccessibleDocuments: vi.fn(),
  listProjectDocuments: vi.fn(),
  uploadDocument: vi.fn(),
  getDocumentById: vi.fn(),
  fetchDocumentBlob: vi.fn(),
  deleteDocument: vi.fn(),
}));

const employeeUser = { id: 'emp-1', name: 'Ada Employee', email: 'ada@devtrack.test', role: 'EMPLOYEE' };
const otherEmployee = { id: 'emp-2', name: 'Linus Employee', email: 'linus@devtrack.test', role: 'EMPLOYEE' };

describe('Module D: Frontend Project Documents Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.setItem('devtrack_token', 'valid-token');
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);
    notificationService.listNotifications.mockResolvedValue({ notifications: [], unreadCount: 0 });
    projectService.listProjects.mockResolvedValue({
      projects: [{ id: 'proj-1', name: 'Docs Alpha' }],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    taskService.listProjectTasks.mockResolvedValue({ tasks: [] });
    issueService.listProjectIssues.mockResolvedValue({ issues: [] });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('lists documents, enforces uploader/manager delete visibility, and uploads via FormData', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/documents');

    documentService.listAccessibleDocuments.mockResolvedValue({
      documents: [
        {
          id: 'doc-own',
          name: 'API Contract',
          originalFilename: 'api.pdf',
          mimeType: 'application/pdf',
          size: 4096,
          category: 'technical',
          project: { id: 'proj-1', name: 'Docs Alpha' },
          uploadedBy: employeeUser,
          createdAt: '2026-12-18T10:00:00.000Z',
        },
        {
          id: 'doc-other',
          name: 'Design Guidelines',
          originalFilename: 'guide.png',
          mimeType: 'image/png',
          size: 8192,
          category: 'design',
          project: { id: 'proj-1', name: 'Docs Alpha' },
          uploadedBy: otherEmployee,
          createdAt: '2026-12-18T11:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    documentService.uploadDocument.mockResolvedValue({ id: 'doc-new' });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('API Contract')).toBeInTheDocument();
    });
    expect(screen.getByText('Design Guidelines')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete API Contract' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Design Guidelines' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Upload Document' }));
    await user.type(screen.getByLabelText('Document title'), 'Sprint Plan');
    const file = new File(['%PDF-1.4\nsample'], 'sprint.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText(/Select file/i), file);
    await user.click(screen.getByRole('button', { name: 'Upload file' }));

    await waitFor(() => {
      expect(documentService.uploadDocument).toHaveBeenCalledWith('proj-1', expect.any(FormData));
    });
  });
});
