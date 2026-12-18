import { useCallback, useEffect, useState } from 'react';
import { FolderKanban, LayoutGrid, Plus, Table2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import ProjectFilters from '../components/projects/ProjectFilters';
import ProjectForm from '../components/projects/ProjectForm';
import ProjectList from '../components/projects/ProjectList';
import { formatProjectDate, ProjectStatusBadge } from '../components/projects/projectMeta';
import { Badge, Button, DataTable, ErrorState, PageHeader, TableSkeleton } from '../components/ui';
import useAuth from '../hooks/useAuth';
import useToast from '../hooks/useToast';
import { getApiErrorMessage } from '../services/authService';
import { createProject, listProjects } from '../services/projectService';

export default function ProjectsPage() {
  const { user, isManager } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 9, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState('cards');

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
    showToast({ title: 'Project created', variant: 'success' });
    if (page !== 1) {
      setPage(1);
    } else {
      await fetchProjects();
    }
  }

  const columns = [
    {
      key: 'name',
      label: 'Project',
      sortable: true,
      render: (p) => (
        <Link to={`/projects/${p.id}`} className="font-medium text-ink hover:text-primary">
          {p.name}
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (p) => <ProjectStatusBadge status={p.status} />,
    },
    {
      key: 'owner',
      label: 'Owner',
      sortable: true,
      sortValue: (p) => p.owner?.name || '',
      render: (p) => <span className="text-xs text-ink-secondary">{p.owner?.name || '—'}</span>,
    },
    {
      key: 'members',
      label: 'Members',
      sortable: true,
      sortValue: (p) => (p.members?.length || 0) + 1,
      render: (p) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {(p.members?.length || 0) + 1} members
        </span>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      render: (p) => (
        <span className="text-xs text-ink-secondary">{formatProjectDate(p.dueDate)}</span>
      ),
    },
  ];

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Projects"
          description="Organize active initiatives, timelines, delivery progress, and team access."
          badge={
            <Badge tone="primary" className="tabular-nums">
              {pagination.total} total
            </Badge>
          }
          actions={
            <>
              <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
                <button
                  type="button"
                  aria-label="Cards view"
                  aria-pressed={viewMode === 'cards'}
                  onClick={() => setViewMode('cards')}
                  className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'cards'
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  aria-label="Table view"
                  aria-pressed={viewMode === 'table'}
                  onClick={() => setViewMode('table')}
                  className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'table'
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Table</span>
                </button>
              </div>

              {isManager && (
                <Button onClick={() => setIsCreateOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Project</span>
                </Button>
              )}
            </>
          }
        />

        <ProjectFilters
          search={search}
          status={status}
          onSearchChange={handleSearchChange}
          onStatusChange={handleStatusChange}
          onReset={handleResetFilters}
        />

        {viewMode === 'table' ? (
          <DataTable
            ariaLabel="Projects table"
            columns={columns}
            rows={projects}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onRetry={fetchProjects}
            onRowClick={(p) => navigate(`/projects/${p.id}`)}
            emptyIcon={FolderKanban}
            emptyTitle="No projects yet"
            emptyDescription={
              search.trim() || status
                ? 'Try clearing filters to view all accessible projects.'
                : 'Projects created for your team will appear here.'
            }
            pagination={pagination}
            onPageChange={setPage}
          />
        ) : isLoading ? (
          <TableSkeleton rows={4} columns={4} />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={fetchProjects} />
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
