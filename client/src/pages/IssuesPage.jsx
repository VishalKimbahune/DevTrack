import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, FolderOpen, Loader2, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import IssueFilters from '../components/issues/IssueFilters';
import IssueForm from '../components/issues/IssueForm';
import IssueList from '../components/issues/IssueList';
import { getApiErrorMessage } from '../services/authService';
import { createIssue, listProjectIssues } from '../services/issueService';
import { getProjectById, listProjects } from '../services/projectService';

export default function IssuesPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoadingIssues, setIsLoadingIssues] = useState(false);
  const [issuesError, setIssuesError] = useState('');

  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setProjectsError('');
    try {
      const result = await listProjects({ limit: 50 });
      const fetchedProjects = result.projects || [];
      setProjects(fetchedProjects);

      if (projectId) {
        const matched = fetchedProjects.find((p) => p.id === projectId);
        if (matched) {
          setActiveProject(matched);
        } else {
          const singleProject = await getProjectById(projectId);
          setActiveProject(singleProject);
        }
      } else {
        setActiveProject(fetchedProjects[0] || null);
      }
    } catch (error) {
      setProjectsError(getApiErrorMessage(error, 'Failed to load projects.'));
      setActiveProject(null);
    } finally {
      setIsLoadingProjects(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const activeProjectId = activeProject?.id;

  const loadIssues = useCallback(async () => {
    if (!activeProjectId) {
      setIssues([]);
      return;
    }

    setIsLoadingIssues(true);
    setIssuesError('');
    try {
      const result = await listProjectIssues(activeProjectId, {
        search: search.trim() || undefined,
        type: type || undefined,
        severity: severity || undefined,
        status: status || undefined,
        page,
        limit: 10,
      });
      setIssues(result.issues);
      setPagination(result.pagination);
    } catch (error) {
      setIssuesError(getApiErrorMessage(error, 'Failed to load issues.'));
    } finally {
      setIsLoadingIssues(false);
    }
  }, [activeProjectId, search, type, severity, status, page]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  function handleProjectSwitch(nextProjectId) {
    setSearch('');
    setType('');
    setSeverity('');
    setStatus('');
    setPage(1);
    navigate(`/projects/${nextProjectId}/issues`);
  }

  function handleSearchChange(val) {
    setSearch(val);
    setPage(1);
  }

  function handleTypeChange(val) {
    setType(val);
    setPage(1);
  }

  function handleSeverityChange(val) {
    setSeverity(val);
    setPage(1);
  }

  function handleStatusChange(val) {
    setStatus(val);
    setPage(1);
  }

  function handleResetFilters() {
    setSearch('');
    setType('');
    setSeverity('');
    setStatus('');
    setPage(1);
  }

  async function handleCreateIssue(payload) {
    await createIssue(activeProjectId, payload);
    setIsCreateOpen(false);
    if (page !== 1) {
      setPage(1);
    } else {
      await loadIssues();
    }
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Issue Tracker</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Report bugs, track severity, and coordinate resolution across project teams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {projects.length > 0 && activeProject && (
              <select
                aria-label="Select project"
                value={activeProject.id}
                onChange={(e) => handleProjectSwitch(e.target.value)}
                className="rounded-md border border-border bg-surface px-3 py-2 text-sm font-medium text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.name}
                  </option>
                ))}
              </select>
            )}

            {activeProject && (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Report Issue</span>
              </button>
            )}
          </div>
        </div>

        {isLoadingProjects ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>Loading workspace projects...</span>
            </div>
          </div>
        ) : projectsError ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{projectsError}</span>
            </div>
            <button
              type="button"
              onClick={loadProjects}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
            >
              Retry
            </button>
          </div>
        ) : !activeProject ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <div className="mx-auto h-10 w-10 rounded-md bg-primary-soft text-primary flex items-center justify-center">
              <FolderOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">No projects available</h2>
            <p className="mt-1 text-sm text-ink-secondary max-w-sm mx-auto">
              Create or join a project before reporting or tracking issues.
            </p>
            <Link
              to="/projects"
              className="mt-5 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
            >
              Go to Projects
            </Link>
          </div>
        ) : (
          <>
            <IssueFilters
              search={search}
              type={type}
              severity={severity}
              status={status}
              onSearchChange={handleSearchChange}
              onTypeChange={handleTypeChange}
              onSeverityChange={handleSeverityChange}
              onStatusChange={handleStatusChange}
              onReset={handleResetFilters}
            />

            {isLoadingIssues ? (
              <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
                <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Loading issues...</span>
                </div>
              </div>
            ) : issuesError ? (
              <div
                role="alert"
                className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-2.5 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{issuesError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadIssues}
                  className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                >
                  Retry
                </button>
              </div>
            ) : (
              <IssueList
                issues={issues}
                pagination={pagination}
                onPageChange={setPage}
                onCreateClick={() => setIsCreateOpen(true)}
                hasActiveFilters={Boolean(search.trim() || type || severity || status)}
              />
            )}
          </>
        )}
      </div>

      {isCreateOpen && activeProject && (
        <IssueForm
          project={activeProject}
          onSubmit={handleCreateIssue}
          onClose={() => setIsCreateOpen(false)}
        />
      )}
    </AppShell>
  );
}
