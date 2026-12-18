import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, Plus } from 'lucide-react';
import AppShell from '../components/AppShell';
import ProjectFilters from '../components/projects/ProjectFilters';
import ProjectForm from '../components/projects/ProjectForm';
import ProjectList from '../components/projects/ProjectList';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { createProject, listProjects } from '../services/projectService';

export default function ProjectsPage() {
  const { user, isManager } = useAuth();

  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const fetchProjects = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = await listProjects({
        search: search.trim() || undefined,
        status: status || undefined,
        page,
        limit: 9,
      });
      setProjects(result.projects);
      setPagination(result.pagination);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load projects.'));
    } finally {
      setIsLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  function handleSearchChange(value) {
    setSearch(value);
    setPage(1);
  }

  function handleStatusChange(value) {
    setStatus(value);
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setStatus('');
    setPage(1);
  }

  async function handleCreateProject(payload) {
    await createProject(payload);
    setIsCreateOpen(false);
    if (page !== 1) {
      setPage(1);
    } else {
      await fetchProjects();
    }
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Projects</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Organize active initiatives, timelines, and team access.
            </p>
          </div>

          {isManager && (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Project</span>
            </button>
          )}
        </div>

        <ProjectFilters
          search={search}
          status={status}
          onSearchChange={handleSearchChange}
          onStatusChange={handleStatusChange}
          onReset={handleResetFilters}
        />

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading projects...</span>
            </div>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={fetchProjects}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        ) : (
          <ProjectList
            projects={projects}
            pagination={pagination}
            currentUserId={user?.id}
            onPageChange={setPage}
            onCreateClick={isManager ? () => setIsCreateOpen(true) : undefined}
            hasActiveFilters={Boolean(search.trim() || status)}
          />
        )}
      </div>

      {isCreateOpen && (
        <ProjectForm onSubmit={handleCreateProject} onClose={() => setIsCreateOpen(false)} />
      )}
    </AppShell>
  );
}
