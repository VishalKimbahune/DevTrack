import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  RefreshCw,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import DashboardCharts from '../components/dashboard/DashboardCharts';
import IssueSummary from '../components/dashboard/IssueSummary';
import ProjectProgress from '../components/dashboard/ProjectProgress';
import RecentActivity from '../components/dashboard/RecentActivity';
import StatCard from '../components/dashboard/StatCard';
import { formatProjectDate } from '../components/projects/projectMeta';
import { TaskPriorityBadge } from '../components/tasks/taskMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import { getAllDashboardData } from '../services/dashboardService';

function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3"
          >
            <div className="h-3 w-24 rounded bg-border" />
            <div className="h-7 w-16 rounded bg-border" />
            <div className="h-3 w-32 rounded bg-sidebar" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface border border-border rounded-lg p-6 shadow-card h-56" />
        <div className="bg-surface border border-border rounded-lg p-6 shadow-card h-56" />
      </div>
    </div>
  );
}

function TaskDeadlineList({ title, emptyText, tasks, badgeLabel, isOverdue = false }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
          {title}
        </h3>
        <span className="text-xs text-ink-secondary tabular-nums">{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-sm text-ink-secondary border border-dashed border-border rounded-md p-4 bg-canvas/50">
          {emptyText}
        </p>
      ) : (
        <ul className="divide-y divide-border border border-border rounded-md">
          {tasks.slice(0, 5).map((task) => (
            <li key={task.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link
                  to={task.project?.id ? `/projects/${task.project.id}/tasks` : '/tasks'}
                  className="text-sm font-medium text-ink hover:text-primary truncate block"
                >
                  {task.title}
                </Link>
                <p className="text-xs text-ink-secondary truncate">
                  {task.project?.name || 'Project'} · {task.assignee?.name || 'Unassigned'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <TaskPriorityBadge priority={task.priority} />
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${
                    isOverdue
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>{task.dueDate ? formatProjectDate(task.dueDate) : badgeLabel}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDashboard = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage('');

    try {
      const result = await getAllDashboardData();
      setData(result);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load dashboard analytics.'));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const overview = data?.overview;
  const projectsData = data?.projectsData;
  const tasksData = data?.tasksData;
  const issuesData = data?.issuesData;
  const activities = data?.activities || [];

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Welcome back, {user?.name || 'Developer'}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Project delivery metrics, task progress, and open issues across your workspace.
            </p>
          </div>

          <button
            type="button"
            disabled={isLoading || isRefreshing}
            onClick={() => loadDashboard(true)}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-60 transition-colors self-start sm:self-auto"
          >
            <RefreshCw
              className={`h-4 w-4 text-ink-secondary ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {isLoading ? (
          <DashboardSkeleton />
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
              onClick={() => loadDashboard(false)}
              className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-canvas self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Total Projects"
                value={overview?.totalProjects ?? 0}
                helper={`${overview?.activeProjects ?? 0} active · ${overview?.completedProjects ?? 0} completed`}
                icon={FolderKanban}
              />
              <StatCard
                label="Task Completion"
                value={`${overview?.taskCompletionPercentage ?? 0}%`}
                helper={`${overview?.completedTasks ?? 0} of ${overview?.totalTasks ?? 0} tasks done`}
                icon={CheckCircle2}
              />
              <StatCard
                label="Pending Tasks"
                value={overview?.pendingTasks ?? 0}
                helper={`${overview?.inProgressTasks ?? 0} currently in progress`}
                icon={ListTodo}
                tone="accent"
              />
              <StatCard
                label="Open Issues"
                value={overview?.openIssues ?? 0}
                helper={`${overview?.criticalIssues ?? 0} critical · ${overview?.totalIssues ?? 0} total`}
                icon={Bug}
                tone="danger"
              />
            </div>

            <DashboardCharts
              tasksByStatus={tasksData?.tasksByStatus}
              tasksByPriority={tasksData?.tasksByPriority}
              projectsByStatus={projectsData?.projectsByStatus}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ProjectProgress projects={projectsData?.projects || []} />
              <IssueSummary
                issuesBySeverity={issuesData?.issuesBySeverity}
                resolutionSummary={issuesData?.resolutionSummary}
                criticalAndHighIssues={issuesData?.criticalAndHighIssues || []}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <section className="lg:col-span-2 bg-surface border border-border rounded-lg p-6 shadow-card space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-ink">
                      Upcoming &amp; Overdue Tasks
                    </h2>
                  </div>
                  <Link to="/tasks" className="text-xs font-medium text-primary hover:underline">
                    Open board
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <TaskDeadlineList
                    title="Overdue"
                    emptyText="No overdue tasks right now."
                    tasks={tasksData?.overdueTasks || []}
                    badgeLabel="Overdue"
                    isOverdue
                  />
                  <TaskDeadlineList
                    title="Due Within 7 Days"
                    emptyText="No upcoming deadlines this week."
                    tasks={tasksData?.dueSoonTasks || []}
                    badgeLabel="Upcoming"
                  />
                </div>
              </section>

              <RecentActivity activities={activities} />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
