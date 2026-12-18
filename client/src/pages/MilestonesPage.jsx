import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Flag,
  LayoutGrid,
  Loader2,
  Plus,
  Search,
  Table2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import MilestoneForm from '../components/milestones/MilestoneForm';
import { formatProjectDate } from '../components/projects/projectMeta';
import { Badge, DataTable, PageHeader, ProgressBar } from '../components/ui';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  createMilestone,
  listAccessibleMilestones,
  listProjectMilestones,
} from '../services/milestoneService';
import { listProjects } from '../services/projectService';

const MILESTONE_BADGE = {
  upcoming: 'bg-subtle text-ink-secondary border-border',
  'in-progress': 'bg-primary-soft text-primary border-primary/25',
  completed: 'bg-teal-soft text-teal border-teal/25',
  overdue: 'bg-danger-soft text-danger border-danger/25',
};

export default function MilestonesPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { isManager } = useAuth();

  const [projects, setProjects] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('cards');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  useEffect(() => {
    listProjects({ limit: 50 })
      .then((res) => setProjects(res.projects || []))
      .catch(() => {});
  }, []);

  const loadMilestones = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const result = projectId
        ? await listProjectMilestones(projectId, {
            status: status || undefined,
            search: search.trim() || undefined,
          })
        : await listAccessibleMilestones({
            project: selectedProjectId || undefined,
            status: status || undefined,
            search: search.trim() || undefined,
          });
      setMilestones(result.milestones || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load milestones.'));
    } finally {
      setIsLoading(false);
    }
  }, [projectId, selectedProjectId, status, search]);

  useEffect(() => {
    loadMilestones();
  }, [loadMilestones]);

  async function handleCreateMilestone(targetProjectId, payload) {
    await createMilestone(targetProjectId, payload);
    setIsCreateOpen(false);
    await loadMilestones();
  }

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Project Milestones"
          description="Track delivery checkpoints, task-backed completion progress, and upcoming deadlines."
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
                <button
                  type="button"
                  disabled={projects.length === 0}
                  onClick={() => setIsCreateOpen(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Milestone</span>
                </button>
              )}
            </>
          }
        />

        {/* Filters */}
        <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search milestones"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search milestones..."
              className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </div>

          {!projectId && (
            <select
              aria-label="Filter milestones by project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter milestones by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
            <span className="text-sm text-ink-secondary">Loading milestones...</span>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={loadMilestones}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        ) : milestones.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <Flag className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">No milestones yet</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Milestones help teams track key project deliverables and task completion targets.
            </p>
          </div>
        ) : viewMode === 'table' ? (
          <DataTable
            ariaLabel="Milestones table"
            rows={milestones}
            onRowClick={(ms) => navigate(`/milestones/${ms.id}`)}
            emptyIcon={Flag}
            emptyTitle="No milestones yet"
            emptyDescription="Milestones help teams track key project deliverables and task completion targets."
            columns={[
              {
                key: 'name',
                label: 'Milestone',
                sortable: true,
                render: (ms) => <span className="font-medium text-ink">{ms.name}</span>,
              },
              {
                key: 'project',
                label: 'Project',
                sortable: true,
                sortValue: (ms) => ms.project?.name || '',
                render: (ms) => (
                  <span className="text-xs text-primary font-medium">
                    {ms.project?.name || 'Project'}
                  </span>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                sortable: true,
                render: (ms) => (
                  <Badge
                    tone={
                      ms.status === 'completed'
                        ? 'success'
                        : ms.status === 'overdue'
                          ? 'danger'
                          : ms.status === 'in-progress'
                            ? 'primary'
                            : 'neutral'
                    }
                    className="capitalize"
                  >
                    {ms.status}
                  </Badge>
                ),
              },
              {
                key: 'progressPercentage',
                label: 'Progress',
                sortable: true,
                render: (ms) => (
                  <div className="w-32">
                    <ProgressBar
                      value={ms.progressPercentage || 0}
                      label={`${ms.name} progress`}
                      size="sm"
                      showPercent
                    />
                  </div>
                ),
              },
              {
                key: 'dueDate',
                label: 'Due Date',
                sortable: true,
                render: (ms) => (
                  <span className="text-xs text-ink-secondary">
                    {formatProjectDate(ms.dueDate)}
                  </span>
                ),
              },
            ]}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {milestones.map((ms) => (
              <Link
                key={ms.id}
                to={`/milestones/${ms.id}`}
                className="bg-surface border border-border rounded-lg p-5 shadow-card hover:border-primary/40 transition-colors flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-primary truncate">
                      {ms.project?.name || 'Project'}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                        MILESTONE_BADGE[ms.status] || MILESTONE_BADGE.upcoming
                      }`}
                    >
                      {ms.status}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-ink">{ms.name}</h3>
                  {ms.description && (
                    <p className="text-xs text-ink-secondary line-clamp-2">{ms.description}</p>
                  )}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-border">
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span>
                      {ms.completedTasksCount || 0} / {ms.totalTasksCount || 0} tasks done
                    </span>
                    <span className="font-semibold text-ink">{ms.progressPercentage || 0}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${ms.name} progress`}
                    aria-valuenow={ms.progressPercentage || 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full rounded-full bg-sidebar overflow-hidden"
                  >
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${ms.progressPercentage || 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink-secondary pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Due {formatProjectDate(ms.dueDate)}
                    </span>
                    {ms.owner?.name && <span>{ms.owner.name}</span>}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {isCreateOpen && (
        <MilestoneForm
          projects={projects}
          defaultProjectId={projectId || selectedProjectId}
          onSubmit={handleCreateMilestone}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </AppShell>
  );
}
