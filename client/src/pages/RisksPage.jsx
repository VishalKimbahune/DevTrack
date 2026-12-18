import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  LayoutList,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  Table2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import RiskForm from '../components/risks/RiskForm';
import { formatProjectDate } from '../components/projects/projectMeta';
import { Badge, DataTable, PageHeader } from '../components/ui';
import { getApiErrorMessage } from '../services/authService';
import { listProjects } from '../services/projectService';
import {
  createRisk,
  listAccessibleRisks,
  listProjectRisks,
} from '../services/riskService';

const SEVERITY_BADGE = {
  low: 'bg-subtle text-ink-secondary border-border',
  medium: 'bg-warning-soft text-warning border-warning/25',
  high: 'bg-warning-soft text-warning border-warning/40',
  critical: 'bg-danger-soft text-danger border-danger/25',
};

export default function RisksPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [risks, setRisks] = useState([]);
  const [viewMode, setViewMode] = useState('list');
  const [filters, setFilters] = useState({
    type: '',
    severity: '',
    category: '',
    status: '',
    search: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  useEffect(() => {
    listProjects({ limit: 50 })
      .then((res) => setProjects(res.projects || []))
      .catch(() => {});
  }, []);

  const loadRisks = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const params = {
        type: filters.type || undefined,
        severity: filters.severity || undefined,
        category: filters.category || undefined,
        status: filters.status || undefined,
        search: filters.search.trim() || undefined,
      };
      const result = projectId
        ? await listProjectRisks(projectId, params)
        : await listAccessibleRisks(params);
      setRisks(result.risks || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load risks and blockers.'));
    } finally {
      setIsLoading(false);
    }
  }, [projectId, filters]);

  useEffect(() => {
    loadRisks();
  }, [loadRisks]);

  async function handleCreateRisk(targetProjectId, payload) {
    await createRisk(targetProjectId, payload);
    setIsCreateOpen(false);
    await loadRisks();
  }

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Risks & Blockers Register"
          description="Identify delivery blockers, assess server-scored severity, and track mitigation plans."
          actions={
            <>
              <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                    viewMode === 'list'
                      ? 'bg-primary-soft text-primary'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>List</span>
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

              <button
                type="button"
                disabled={projects.length === 0}
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Report Risk / Blocker</span>
              </button>
            </>
          }
        />

        {/* Filters */}
        <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <div className="relative md:col-span-2">
            <Search
              className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search risks"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search register..."
              className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All types</option>
            <option value="risk">Risks</option>
            <option value="blocker">Blockers</option>
          </select>

          <select
            aria-label="Filter by severity"
            value={filters.severity}
            onChange={(e) => setFilters({ ...filters, severity: e.target.value })}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All categories</option>
            <option value="technical">Technical</option>
            <option value="resource">Resource</option>
            <option value="schedule">Schedule</option>
            <option value="operational">Operational</option>
            <option value="external">External</option>
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="mitigating">Mitigating</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
            <span className="text-sm text-ink-secondary">Loading risk register...</span>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 flex items-center justify-between gap-4 text-sm text-red-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={loadRisks}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        ) : risks.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <ShieldAlert className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">No risks or blockers logged</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Report operational blockers or project risks early so owners can mitigate them.
            </p>
          </div>
        ) : viewMode === 'table' ? (
          <DataTable
            ariaLabel="Risks and blockers table"
            rows={risks}
            onRowClick={(r) => navigate(`/risks/${r.id}`)}
            emptyIcon={ShieldAlert}
            emptyTitle="No risks or blockers logged"
            emptyDescription="Report operational blockers or project risks early so owners can mitigate them."
            columns={[
              {
                key: 'title',
                label: 'Title',
                sortable: true,
                render: (item) => <span className="font-medium text-ink">{item.title}</span>,
              },
              {
                key: 'type',
                label: 'Type',
                sortable: true,
                render: (item) => (
                  <Badge tone="neutral" className="capitalize">
                    {item.type}
                  </Badge>
                ),
              },
              {
                key: 'severity',
                label: 'Severity',
                sortable: true,
                render: (item) => (
                  <Badge
                    tone={
                      item.severity === 'critical'
                        ? 'danger'
                        : item.severity === 'high' || item.severity === 'medium'
                          ? 'warning'
                          : 'neutral'
                    }
                    className="capitalize"
                  >
                    {item.severity}
                  </Badge>
                ),
              },
              {
                key: 'status',
                label: 'Status',
                sortable: true,
                render: (item) => (
                  <span className="text-xs capitalize text-ink-secondary">{item.status}</span>
                ),
              },
              {
                key: 'project',
                label: 'Project',
                sortable: true,
                sortValue: (item) => item.project?.name || '',
                render: (item) => (
                  <span className="text-xs text-ink-secondary">
                    {item.project?.name || 'Project'}
                  </span>
                ),
              },
              {
                key: 'owner',
                label: 'Owner',
                sortable: true,
                sortValue: (item) => item.owner?.name || '',
                render: (item) => (
                  <span className="text-xs text-ink-secondary">
                    {item.owner?.name || 'Unassigned'}
                  </span>
                ),
              },
            ]}
          />
        ) : (
          <div className="space-y-3">
            {risks.map((item) => (
              <Link
                key={item.id}
                to={`/risks/${item.id}`}
                className={`block bg-surface border rounded-lg p-5 shadow-card hover:border-primary/40 transition-colors ${
                  item.severity === 'critical' ? 'border-red-200' : 'border-border'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-sidebar border border-border px-2 py-0.5 text-xs font-medium capitalize text-ink">
                        {item.type}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-medium capitalize ${
                          SEVERITY_BADGE[item.severity] || SEVERITY_BADGE.medium
                        }`}
                      >
                        {item.severity}
                      </span>
                      <span className="text-xs capitalize text-ink-secondary">{item.status}</span>
                      {item.isOverdue && (
                        <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 border border-red-200">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Overdue
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                    <p className="text-xs text-ink-secondary line-clamp-1">{item.description}</p>
                  </div>

                  <div className="text-xs text-ink-secondary sm:text-right shrink-0 space-y-1">
                    <p className="font-medium text-ink">{item.project?.name || 'Project'}</p>
                    <p>Owner: {item.owner?.name || 'Unassigned'}</p>
                    {item.dueDate && (
                      <p className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {formatProjectDate(item.dueDate)}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {isCreateOpen && (
        <RiskForm
          projects={projects}
          defaultProjectId={projectId}
          onSubmit={handleCreateRisk}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </AppShell>
  );
}
