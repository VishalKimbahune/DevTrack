import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckSquare, FolderOpen, Kanban, Loader2, Plus, Table2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import TaskBoard from '../components/tasks/TaskBoard';
import TaskDetails from '../components/tasks/TaskDetails';
import TaskFilters from '../components/tasks/TaskFilters';
import TaskForm from '../components/tasks/TaskForm';
import { TaskPriorityBadge, TaskStatusBadge } from '../components/tasks/taskMeta';
import { DataTable, PageHeader } from '../components/ui';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { getProjectById, listProjects } from '../services/projectService';
import {
  assignTask,
  createTask,
  deleteTask,
  listProjectTasks,
  updateTask,
  updateTaskStatus,
} from '../services/taskService';

export default function TasksPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user, isManager } = useAuth();

  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  const [tasks, setTasks] = useState([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [actionError, setActionError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [assignee, setAssignee] = useState('');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [updatingTaskId, setUpdatingTaskId] = useState(null);
  const [viewMode, setViewMode] = useState('board');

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

  const loadTasks = useCallback(async () => {
    if (!activeProjectId) {
      setTasks([]);
      return;
    }

    setIsLoadingTasks(true);
    setTasksError('');
    try {
      const result = await listProjectTasks(activeProjectId, {
        search: search.trim() || undefined,
        status: status || undefined,
        priority: priority || undefined,
        assignee: assignee || undefined,
        limit: 100,
      });
      setTasks(result.tasks);
    } catch (error) {
      setTasksError(getApiErrorMessage(error, 'Failed to load tasks.'));
    } finally {
      setIsLoadingTasks(false);
    }
  }, [activeProjectId, search, status, priority, assignee]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  function handleProjectSwitch(nextProjectId) {
    setSearch('');
    setStatus('');
    setPriority('');
    setAssignee('');
    setSelectedTask(null);
    navigate(`/projects/${nextProjectId}/tasks`);
  }

  function handleResetFilters() {
    setSearch('');
    setStatus('');
    setPriority('');
    setAssignee('');
  }

  async function handleCreateTask(payload) {
    const created = await createTask(activeProjectId, payload);
    setIsCreateOpen(false);
    setTasks((prev) => [created, ...prev]);
  }

  async function handleUpdateTask(payload) {
    const updated = await updateTask(editingTask.id, payload);
    setEditingTask(null);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (selectedTask?.id === updated.id) {
      setSelectedTask(updated);
    }
  }

  async function handleMoveTask(taskId, nextStatus) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === nextStatus) return;

    setActionError('');
    setUpdatingTaskId(taskId);
    try {
      const updated = await updateTaskStatus(taskId, nextStatus);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      if (selectedTask?.id === updated.id) {
        setSelectedTask(updated);
      }
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to update task status.'));
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleAssignTask(taskId, assigneeId) {
    setActionError('');
    setUpdatingTaskId(taskId);
    try {
      const updated = await assignTask(taskId, assigneeId);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      if (selectedTask?.id === updated.id) {
        setSelectedTask(updated);
      }
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to update task assignee.'));
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleDeleteTask(taskId) {
    setActionError('');
    setUpdatingTaskId(taskId);
    try {
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setSelectedTask(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, 'Unable to delete task.'));
    } finally {
      setUpdatingTaskId(null);
    }
  }

  return (
    <AppShell>
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title="Task Board"
          description="Track deliverables, assign owners, and move work across workflow stages."
          actions={
            <>
              {projects.length > 0 && activeProject && (
                <select
                  aria-label="Select project"
                  value={activeProject.id}
                  onChange={(e) => handleProjectSwitch(e.target.value)}
                  className="h-9 rounded-md border border-border bg-surface px-3 text-[13px] font-medium text-ink focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name}
                    </option>
                  ))}
                </select>
              )}

              {activeProject && (
                <>
                  <div className="inline-flex rounded-md border border-border bg-surface p-0.5">
                    <button
                      type="button"
                      aria-label="Board view"
                      aria-pressed={viewMode === 'board'}
                      onClick={() => setViewMode('board')}
                      className={`rounded px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                        viewMode === 'board'
                          ? 'bg-primary-soft text-primary'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Board</span>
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
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover transition-colors"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>New Task</span>
                  </button>
                </>
              )}
            </>
          }
        />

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
              Create or join a project first before managing tasks on the Kanban board.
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
            <TaskFilters
              project={activeProject}
              search={search}
              status={status}
              priority={priority}
              assignee={assignee}
              onSearchChange={setSearch}
              onStatusChange={setStatus}
              onPriorityChange={setPriority}
              onAssigneeChange={setAssignee}
              onReset={handleResetFilters}
            />

            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            )}

            {isLoadingTasks ? (
              <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
                <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Loading tasks...</span>
                </div>
              </div>
            ) : tasksError ? (
              <div
                role="alert"
                className="bg-surface border border-red-200 rounded-lg p-6 shadow-card flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-2.5 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{tasksError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadTasks}
                  className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas"
                >
                  Retry
                </button>
              </div>
            ) : viewMode === 'table' ? (
              <DataTable
                ariaLabel="Tasks table"
                rows={tasks}
                onRowClick={setSelectedTask}
                emptyIcon={CheckSquare}
                emptyTitle="No matching tasks"
                emptyDescription="Create a task or adjust filters to view deliverables."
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
                    sortable: true,
                    sortValue: (t) => t.assignee?.name || '',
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
            ) : (
              <TaskBoard
                tasks={tasks}
                onSelectTask={setSelectedTask}
                onMoveTask={handleMoveTask}
                updatingTaskId={updatingTaskId}
              />
            )}
          </>
        )}
      </div>

      {isCreateOpen && activeProject && (
        <TaskForm
          project={activeProject}
          onSubmit={handleCreateTask}
          onClose={() => setIsCreateOpen(false)}
        />
      )}

      {editingTask && activeProject && (
        <TaskForm
          project={activeProject}
          initialTask={editingTask}
          onSubmit={handleUpdateTask}
          onClose={() => setEditingTask(null)}
        />
      )}

      {selectedTask && activeProject && (
        <TaskDetails
          task={selectedTask}
          project={activeProject}
          currentUserId={user?.id}
          isManager={isManager}
          onClose={() => setSelectedTask(null)}
          onEdit={(taskToEdit) => {
            setSelectedTask(null);
            setEditingTask(taskToEdit);
          }}
          onDelete={handleDeleteTask}
          onStatusChange={handleMoveTask}
          onAssignChange={handleAssignTask}
          isUpdating={updatingTaskId === selectedTask.id}
        />
      )}
    </AppShell>
  );
}
