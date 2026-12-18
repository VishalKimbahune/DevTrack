import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  ArrowLeft,
  Bug,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  Flag,
  LayoutGrid,
  Pencil,
  Trash2,
  TriangleAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import ProjectForm from '../components/projects/ProjectForm';
import { formatProjectDate, ProjectStatusBadge } from '../components/projects/projectMeta';
import { TaskPriorityBadge, TaskStatusBadge } from '../components/tasks/taskMeta';
import { IssueSeverityBadge, IssueStatusBadge } from '../components/issues/issueMeta';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  ProgressBar,
  SkeletonBlock,
  Tabs,
} from '../components/ui';
import useAuth from '../hooks/useAuth';
import useToast from '../hooks/useToast';
import { getApiErrorMessage } from '../services/authService';
import { getDashboardActivity } from '../services/dashboardService';
import { listProjectDocuments } from '../services/documentService';
import { listProjectIssues } from '../services/issueService';
import { listProjectMilestones } from '../services/milestoneService';
import {
  addProjectMember,
  deleteProject,
  getProjectById,
  removeProjectMember,
  updateProject,
} from '../services/projectService';
import { listProjectRisks } from '../services/riskService';
import { listProjectTasks } from '../services/taskService';
import { listManagerTimesheets } from '../services/timesheetService';

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isManager } = useAuth();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  // Workspace module snapshots
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [risks, setRisks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [activities, setActivities] = useState([]);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberError, setMemberError] = useState('');
  const [isUpdatingMembers, setIsUpdatingMembers] = useState(false);

  const loadProject = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await getProjectById(id);
      setProject(data);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to load project details.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  const loadWorkspaceModules = useCallback(async () => {
    if (!id) return;
    setIsLoadingWorkspace(true);
    try {
      const safeCall = (fn) => {
        try {
          return fn();
        } catch {
          return Promise.resolve(null);
        }
      };

      const [tRes, iRes, mRes, rRes, dRes, actRes, tsRes] = await Promise.all([
        safeCall(() =>
          typeof listProjectTasks === 'function'
            ? listProjectTasks(id, { limit: 50 }).catch(() => ({ tasks: [] }))
            : Promise.resolve({ tasks: [] })
        ),
        safeCall(() =>
          typeof listProjectIssues === 'function'
            ? listProjectIssues(id, { limit: 50 }).catch(() => ({ issues: [] }))
            : Promise.resolve({ issues: [] })
        ),
        safeCall(() =>
          typeof listProjectMilestones === 'function'
            ? listProjectMilestones(id, { limit: 50 }).catch(() => ({ milestones: [] }))
            : Promise.resolve({ milestones: [] })
        ),
        safeCall(() =>
          typeof listProjectRisks === 'function'
            ? listProjectRisks(id, { limit: 50 }).catch(() => ({ risks: [] }))
            : Promise.resolve({ risks: [] })
        ),
        safeCall(() =>
          typeof listProjectDocuments === 'function'
            ? listProjectDocuments(id, { limit: 50 }).catch(() => ({ documents: [] }))
            : Promise.resolve({ documents: [] })
        ),
        safeCall(() =>
          typeof getDashboardActivity === 'function'
            ? getDashboardActivity().catch(() => [])
            : Promise.resolve([])
        ),
        safeCall(() =>
          isManager && typeof listManagerTimesheets === 'function'
            ? listManagerTimesheets({ project: id, limit: 20 }).catch(() => ({ timesheets: [] }))
            : Promise.resolve({ timesheets: [] })
        ),
      ]);

      setTasks(tRes?.tasks || []);
      setIssues(iRes?.issues || []);
      setMilestones(mRes?.milestones || []);
      setRisks(rRes?.risks || []);
      setDocuments(dRes?.documents || []);
      setTimesheets(tsRes?.timesheets || []);
      setActivities(
        (actRes || []).filter((a) => (a.project?.id || a.project?._id || a.project) === id)
      );
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, [id, isManager]);

  useEffect(() => {
    loadProject();
    loadWorkspaceModules();
  }, [loadProject, loadWorkspaceModules]);

  const ownerId = project?.owner?.id || project?.owner?._id;
  const isOwner = Boolean(isManager && user?.id && ownerId && user.id === ownerId);

  const progressStats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'done').length;
    const pct = total === 0 ? (project?.status === 'completed' ? 100 : 0) : Math.round((completed / total) * 100);
    return { total, completed, pct };
  }, [tasks, project?.status]);

  const tabs = useMemo(() => {
    const base = [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare, count: tasks.length },
      { id: 'issues', label: 'Issues', icon: Bug, count: issues.length },
      { id: 'milestones', label: 'Milestones', icon: Flag, count: milestones.length },
      { id: 'risks', label: 'Risks', icon: TriangleAlert, count: risks.length },
      { id: 'documents', label: 'Documents', icon: FileText, count: documents.length },
      ...(isManager
        ? [{ id: 'timesheets', label: 'Timesheets', icon: Clock, count: timesheets.length }]
        : []),
      { id: 'activity', label: 'Activity', icon: ActivityIcon, count: activities.length },
    ];
    return base;
  }, [tasks.length, issues.length, milestones.length, risks.length, documents.length, timesheets.length, activities.length, isManager]);

  async function handleUpdateProject(payload) {
    const updated = await updateProject(id, payload);
    setProject(updated);
    setIsEditOpen(false);
    showToast({ title: 'Project updated', variant: 'success' });
  }

  async function handleDeleteProject() {
    setIsDeleting(true);
    setErrorMessage('');
    try {
      await deleteProject(id);
      showToast({ title: 'Project deleted', variant: 'info' });
      navigate('/projects', { replace: true });
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to delete project.'));
      setIsDeleting(false);
      setIsConfirmingDelete(false);
    }
  }

  async function handleAddMember(event) {
    event.preventDefault();
    setMemberError('');
    const trimmedEmail = memberEmail.trim();

    if (!trimmedEmail) {
      setMemberError('Enter a teammate email address');
      return;
    }

    setIsUpdatingMembers(true);
    try {
      const updated = await addProjectMember(id, { email: trimmedEmail });
      setProject(updated);
      setMemberEmail('');
      showToast({ title: 'Member added to project', variant: 'success' });
    } catch (error) {
      setMemberError(getApiErrorMessage(error, 'Unable to add member.'));
    } finally {
      setIsUpdatingMembers(false);
    }
  }

  async function handleRemoveMember(memberId) {
    setMemberError('');
    setIsUpdatingMembers(true);
    try {
      const updated = await removeProjectMember(id, memberId);
      setProject(updated);
      showToast({ title: 'Member removed from project', variant: 'info' });
    } catch (error) {
      setMemberError(getApiErrorMessage(error, 'Unable to remove member.'));
    } finally {
      setIsUpdatingMembers(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <div>
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Projects</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
            <SkeletonBlock className="h-7 w-64" />
            <SkeletonBlock className="h-4 w-full max-w-xl" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
            </div>
          </div>
        ) : errorMessage || !project ? (
          <ErrorState message={errorMessage || 'Project not found.'} onRetry={loadProject} />
        ) : (
          <>
            {/* Workspace Header */}
            <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-semibold tracking-tight text-ink">
                      {project.name}
                    </h1>
                    <ProjectStatusBadge status={project.status} />
                  </div>
                  <p className="mt-2 text-sm text-ink-secondary whitespace-pre-line">
                    {project.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/projects/${project.id}/tasks`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Task Board</span>
                  </Link>

                  <Link
                    to={`/projects/${project.id}/issues`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas transition-colors"
                  >
                    <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Issues</span>
                  </Link>

                  {isOwner && (
                    <>
                      <Button variant="secondary" size="sm" onClick={() => setIsEditOpen(true)}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </Button>

                      {!isConfirmingDelete ? (
                        <Button
                          variant="danger-outline"
                          size="sm"
                          onClick={() => setIsConfirmingDelete(true)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="danger"
                            size="sm"
                            isLoading={isDeleting}
                            onClick={handleDeleteProject}
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm delete'}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => setIsConfirmingDelete(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Project Meta Grid */}
              <div className="pt-5 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center gap-2.5">
                  <Avatar name={project.owner?.name} src={project.owner?.profileImageUrl} size="sm" />
                  <div className="min-w-0">
                    <span className="text-xs text-ink-secondary block">Project Owner</span>
                    <span className="font-medium text-ink truncate block">
                      {project.owner?.name}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Team Members</span>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex -space-x-1.5 shrink-0">
                      {[project.owner, ...(project.members || [])]
                        .filter(Boolean)
                        .slice(0, 5)
                        .map((m, idx) => (
                          <Avatar
                            key={m.id || m._id || idx}
                            name={m.name}
                            src={m.profileImageUrl}
                            size="xs"
                            className="ring-2 ring-surface"
                          />
                        ))}
                    </div>
                    <span className="text-xs font-medium text-ink">
                      {(project.members?.length || 0) + 1} total
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-xs text-ink-secondary block">Schedule</span>
                  <span className="font-medium text-ink inline-flex items-center gap-1.5 mt-0.5">
                    <Calendar className="h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
                    {formatProjectDate(project.startDate)} → {formatProjectDate(project.dueDate)}
                  </span>
                </div>

                <div>
                  <ProgressBar
                    value={progressStats.pct}
                    label="Delivery progress"
                    showPercent
                  />
                  <span className="text-[11px] text-ink-secondary block mt-1">
                    {progressStats.completed} of {progressStats.total} tasks completed
                  </span>
                </div>
              </div>

              {/* Workspace Tabs */}
              <Tabs
                tabs={tabs}
                activeTab={activeTab}
                onChange={setActiveTab}
                ariaLabel="Project workspace sections"
                className="-mx-6 px-6 pt-1"
              />
            </div>

            {/* Tab Content */}
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                      <h2 className="text-base font-semibold text-ink">Project Members</h2>
                    </div>
                    <span className="text-xs text-ink-secondary">
                      {(project.members?.length || 0) + 1} total
                    </span>
                  </div>

                  {isOwner && (
                    <form onSubmit={handleAddMember} noValidate className="space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="email"
                          aria-label="Member email address"
                          value={memberEmail}
                          onChange={(e) => setMemberEmail(e.target.value)}
                          placeholder="Add teammate by email (e.g. dev@company.com)"
                          className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <Button type="submit" isLoading={isUpdatingMembers}>
                          <UserPlus className="h-4 w-4" aria-hidden="true" />
                          <span>Add member</span>
                        </Button>
                      </div>
                      {memberError && (
                        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                          {memberError}
                        </p>
                      )}
                    </form>
                  )}

                  <ul className="divide-y divide-border border border-border rounded-md">
                    <li className="px-4 py-3 flex items-center justify-between bg-canvas/50">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={project.owner?.name} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">
                            {project.owner?.name}
                          </p>
                          <p className="text-xs text-ink-secondary truncate">
                            {project.owner?.email}
                          </p>
                        </div>
                      </div>
                      <Badge tone="primary">Owner</Badge>
                    </li>

                    {!project.members || project.members.length === 0 ? (
                      <li className="px-4 py-4 text-sm text-ink-secondary">
                        No additional members assigned to this project yet.
                      </li>
                    ) : (
                      project.members.map((member) => {
                        const memberId = member.id || member._id;
                        return (
                          <li key={memberId} className="px-4 py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Avatar name={member.name} size="sm" />
                              <div className="min-w-0">
                                <Link
                                  to={`/employees/${memberId}`}
                                  className="text-sm font-medium text-ink hover:text-primary truncate block"
                                >
                                  {member.name}
                                </Link>
                                <p className="text-xs text-ink-secondary truncate">{member.email}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              <Badge tone="neutral">Member</Badge>
                              {isOwner && (
                                <button
                                  type="button"
                                  disabled={isUpdatingMembers}
                                  onClick={() => handleRemoveMember(memberId)}
                                  className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>

                {/* Contextual Operations Summary */}
                <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
                  <h2 className="text-base font-semibold text-ink">Project Operations</h2>
                  <div className="space-y-2.5 text-sm">
                    <Link
                      to={`/projects/${project.id}/tasks`}
                      className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3.5 py-2.5 hover:border-primary/40 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <CheckSquare className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Tasks</span>
                      </span>
                      <Badge tone="neutral">{tasks.length}</Badge>
                    </Link>

                    <Link
                      to={`/projects/${project.id}/issues`}
                      className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3.5 py-2.5 hover:border-primary/40 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <Bug className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Issues</span>
                      </span>
                      <Badge tone="neutral">{issues.length}</Badge>
                    </Link>

                    <Link
                      to={`/projects/${project.id}/milestones`}
                      className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3.5 py-2.5 hover:border-primary/40 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <Flag className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Milestones</span>
                      </span>
                      <Badge tone="neutral">{milestones.length}</Badge>
                    </Link>

                    <Link
                      to={`/projects/${project.id}/risks`}
                      className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3.5 py-2.5 hover:border-primary/40 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <TriangleAlert className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Risks &amp; Blockers</span>
                      </span>
                      <Badge tone="neutral">{risks.length}</Badge>
                    </Link>

                    <Link
                      to={`/projects/${project.id}/documents`}
                      className="flex items-center justify-between rounded-md border border-border bg-canvas/50 px-3.5 py-2.5 hover:border-primary/40 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 font-medium text-ink">
                        <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Documents</span>
                      </span>
                      <Badge tone="neutral">{documents.length}</Badge>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Project Tasks</h2>
                  <Link
                    to={`/projects/${project.id}/tasks`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open full Kanban board
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project tasks table"
                  isLoading={isLoadingWorkspace}
                  rows={tasks}
                  emptyTitle="No tasks in this project"
                  emptyDescription="Create or manage tasks on the project task board."
                  columns={[
                    {
                      key: 'title',
                      label: 'Task',
                      sortable: true,
                      render: (t) => <span className="font-medium text-ink">{t.title}</span>,
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      sortable: true,
                      render: (t) => <TaskStatusBadge status={t.status} />,
                    },
                    {
                      key: 'priority',
                      label: 'Priority',
                      sortable: true,
                      render: (t) => <TaskPriorityBadge priority={t.priority} />,
                    },
                    {
                      key: 'assignee',
                      label: 'Assignee',
                      sortValue: (t) => t.assignee?.name || '',
                      sortable: true,
                      render: (t) => (
                        <span className="text-xs text-ink-secondary">
                          {t.assignee?.name || 'Unassigned'}
                        </span>
                      ),
                    },
                    {
                      key: 'dueDate',
                      label: 'Due Date',
                      sortable: true,
                      render: (t) => (
                        <span className="text-xs text-ink-secondary">
                          {formatProjectDate(t.dueDate)}
                        </span>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {activeTab === 'issues' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Project Issues</h2>
                  <Link
                    to={`/projects/${project.id}/issues`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Manage project issues
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project issues table"
                  isLoading={isLoadingWorkspace}
                  rows={issues}
                  onRowClick={(issue) => navigate(`/issues/${issue.id}`)}
                  emptyTitle="No issues reported"
                  emptyDescription="Report and track bugs or improvements for this project."
                  columns={[
                    {
                      key: 'title',
                      label: 'Issue',
                      sortable: true,
                      render: (i) => <span className="font-medium text-ink">{i.title}</span>,
                    },
                    {
                      key: 'type',
                      label: 'Type',
                      sortable: true,
                      render: (i) => <Badge tone="neutral" className="capitalize">{i.type}</Badge>,
                    },
                    {
                      key: 'severity',
                      label: 'Severity',
                      sortable: true,
                      render: (i) => <IssueSeverityBadge severity={i.severity} />,
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      sortable: true,
                      render: (i) => <IssueStatusBadge status={i.status} />,
                    },
                    {
                      key: 'reporter',
                      label: 'Reporter',
                      sortable: true,
                      sortValue: (i) => i.reporter?.name || '',
                      render: (i) => (
                        <span className="text-xs text-ink-secondary">
                          {i.reporter?.name || 'User'}
                        </span>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {activeTab === 'milestones' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Project Milestones</h2>
                  <Link
                    to={`/projects/${project.id}/milestones`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open milestones view
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project milestones table"
                  isLoading={isLoadingWorkspace}
                  rows={milestones}
                  onRowClick={(ms) => navigate(`/milestones/${ms.id}`)}
                  emptyTitle="No milestones yet"
                  emptyDescription="Track project release checkpoints and task completion targets."
                  columns={[
                    {
                      key: 'name',
                      label: 'Milestone',
                      sortable: true,
                      render: (ms) => <span className="font-medium text-ink">{ms.name}</span>,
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
              </div>
            )}

            {activeTab === 'risks' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Risks &amp; Blockers</h2>
                  <Link
                    to={`/projects/${project.id}/risks`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open risk register
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project risks table"
                  isLoading={isLoadingWorkspace}
                  rows={risks}
                  onRowClick={(r) => navigate(`/risks/${r.id}`)}
                  emptyTitle="No risks or blockers recorded"
                  emptyDescription="Log risks and blockers to monitor delivery exposure."
                  columns={[
                    {
                      key: 'title',
                      label: 'Title',
                      sortable: true,
                      render: (r) => <span className="font-medium text-ink">{r.title}</span>,
                    },
                    {
                      key: 'type',
                      label: 'Type',
                      sortable: true,
                      render: (r) => <Badge tone="neutral" className="capitalize">{r.type}</Badge>,
                    },
                    {
                      key: 'severity',
                      label: 'Severity',
                      sortable: true,
                      render: (r) => (
                        <Badge
                          tone={
                            r.severity === 'critical'
                              ? 'danger'
                              : r.severity === 'high' || r.severity === 'medium'
                                ? 'warning'
                                : 'neutral'
                          }
                          className="capitalize"
                        >
                          {r.severity}
                        </Badge>
                      ),
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      sortable: true,
                      render: (r) => <span className="text-xs capitalize text-ink-secondary">{r.status}</span>,
                    },
                  ]}
                />
              </div>
            )}

            {activeTab === 'documents' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Project Documents</h2>
                  <Link
                    to={`/projects/${project.id}/documents`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open document library
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project documents table"
                  isLoading={isLoadingWorkspace}
                  rows={documents}
                  emptyTitle="No documents uploaded"
                  emptyDescription="Upload specifications, contracts, or reports in the document library."
                  columns={[
                    {
                      key: 'name',
                      label: 'Document',
                      sortable: true,
                      render: (d) => <span className="font-medium text-ink">{d.name}</span>,
                    },
                    {
                      key: 'category',
                      label: 'Category',
                      sortable: true,
                      render: (d) => <Badge tone="neutral" className="capitalize">{d.category}</Badge>,
                    },
                    {
                      key: 'uploadedBy',
                      label: 'Uploaded By',
                      sortable: true,
                      sortValue: (d) => d.uploadedBy?.name || '',
                      render: (d) => (
                        <span className="text-xs text-ink-secondary">
                          {d.uploadedBy?.name || 'User'}
                        </span>
                      ),
                    },
                    {
                      key: 'createdAt',
                      label: 'Uploaded',
                      sortable: true,
                      render: (d) => (
                        <span className="text-xs text-ink-secondary">
                          {formatProjectDate(d.createdAt)}
                        </span>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {activeTab === 'timesheets' && isManager && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-ink">Project Timesheets</h2>
                  <Link to="/timesheets" className="text-xs font-medium text-primary hover:underline">
                    Open timesheet approvals
                  </Link>
                </div>
                <DataTable
                  ariaLabel="Project timesheets table"
                  isLoading={isLoadingWorkspace}
                  rows={timesheets}
                  emptyTitle="No timesheets matching this project"
                  emptyDescription="Team timesheets logged against this project will appear here."
                  columns={[
                    {
                      key: 'employee',
                      label: 'Employee',
                      sortable: true,
                      sortValue: (t) => t.employee?.name || '',
                      render: (t) => (
                        <span className="font-medium text-ink">{t.employee?.name || 'Employee'}</span>
                      ),
                    },
                    {
                      key: 'weekStartDate',
                      label: 'Week',
                      sortable: true,
                      render: (t) => (
                        <span className="text-xs text-ink-secondary">
                          {formatProjectDate(t.weekStartDate)} – {formatProjectDate(t.weekEndDate)}
                        </span>
                      ),
                    },
                    {
                      key: 'totalMinutes',
                      label: 'Hours',
                      sortable: true,
                      render: (t) => (
                        <span className="text-xs font-medium text-ink tabular-nums">
                          {((t.totalMinutes || 0) / 60).toFixed(1)}h
                        </span>
                      ),
                    },
                    {
                      key: 'status',
                      label: 'Status',
                      sortable: true,
                      render: (t) => (
                        <Badge
                          tone={
                            t.status === 'approved'
                              ? 'success'
                              : t.status === 'rejected'
                                ? 'danger'
                                : t.status === 'submitted'
                                  ? 'warning'
                                  : 'neutral'
                          }
                          className="capitalize"
                        >
                          {t.status}
                        </Badge>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
                <h2 className="text-base font-semibold text-ink">Project Activity Log</h2>
                {activities.length === 0 ? (
                  <EmptyState
                    icon={ActivityIcon}
                    title="No recent project activity"
                    description="Updates on tasks, issues, milestones, and risks for this project will appear here."
                    className="border-0 shadow-none p-6"
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {activities.map((act) => (
                      <li key={act.id} className="py-3 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm text-ink">{act.description}</p>
                          <p className="text-xs text-ink-secondary mt-0.5">
                            {act.user?.name || 'User'} · {act.action}
                          </p>
                        </div>
                        <span className="text-xs text-ink-secondary shrink-0">
                          {formatProjectDate(act.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {isEditOpen && project && (
        <ProjectForm
          initialProject={project}
          onSubmit={handleUpdateProject}
          onClose={() => setIsEditOpen(false)}
        />
      )}
    </AppShell>
  );
}
