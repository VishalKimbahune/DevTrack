import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Bug,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  ListTodo,
  RefreshCw,
  ShieldAlert,
  Users,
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
import {
  getAllDashboardData,
  getEmployeeDashboard,
  getManagerDashboard,
} from '../services/dashboardService';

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
                  {task.project?.name || 'Project'}
                  {task.assignee?.name ? ` · ${task.assignee.name}` : ''}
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

function ManagerWorkforceWidgets({ managerData }) {
  const departments = managerData?.departmentWorkload || [];
  const employees = managerData?.employeeWorkload || [];
  const projectHealth = managerData?.projectHealth || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Department Workload</h2>
          <Link to="/teams" className="text-xs font-medium text-primary hover:underline">
            Manage
          </Link>
        </div>

        {departments.length === 0 ? (
          <p className="text-sm text-ink-secondary">No active departments configured.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {departments.map((dept) => (
              <li key={dept.id} className="px-3.5 py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-ink">{dept.name}</p>
                  <p className="text-xs text-ink-secondary">{dept.employeeCount} employees</p>
                </div>
                <span className="rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                  {dept.openTasksCount} open tasks
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Employee Workload</h2>
          <Link to="/employees" className="text-xs font-medium text-primary hover:underline">
            Directory
          </Link>
        </div>

        {employees.length === 0 ? (
          <p className="text-sm text-ink-secondary">No active employees found.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {employees.slice(0, 6).map((emp) => (
              <li key={emp.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <Link
                    to={`/employees/${emp.id}`}
                    className="font-medium text-ink hover:text-primary truncate block"
                  >
                    {emp.name}
                  </Link>
                  <p className="text-xs text-ink-secondary truncate">
                    {emp.designation || emp.role}
                  </p>
                </div>
                <span className="text-xs text-ink-secondary tabular-nums shrink-0">
                  {emp.openTasks} open · {emp.completedTasks} done
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Project Health</h2>
          <Link to="/projects" className="text-xs font-medium text-primary hover:underline">
            All projects
          </Link>
        </div>

        {projectHealth.length === 0 ? (
          <p className="text-sm text-ink-secondary">No projects available.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {projectHealth.slice(0, 6).map((proj) => (
              <li key={proj.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <Link
                    to={`/projects/${proj.id}`}
                    className="font-medium text-ink hover:text-primary truncate block"
                  >
                    {proj.name}
                  </Link>
                  <p className="text-xs text-ink-secondary">
                    {proj.overdueTasks} overdue · {proj.openCriticalIssues} critical
                  </p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-xs font-medium capitalize shrink-0 ${
                    proj.healthStatus === 'at-risk'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : proj.healthStatus === 'completed'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-primary-soft text-primary border-primary/20'
                  }`}
                >
                  {proj.healthStatus}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ManagerOperationsWidgets({ managerData }) {
  const metrics = managerData?.metrics || {};
  const teamHours = managerData?.teamWorkingHoursSummary || [];
  const upcomingMilestones = managerData?.upcomingMilestones || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending Approvals"
          value={metrics.pendingTimesheetApprovals ?? 0}
          helper={`${metrics.totalApprovedHours ?? 0}h approved overall`}
          icon={Clock}
          tone="accent"
        />
        <StatCard
          label="Upcoming Milestones"
          value={metrics.upcomingMilestonesCount ?? 0}
          helper={`${metrics.overdueMilestonesCount ?? 0} overdue milestones`}
          icon={Flag}
        />
        <StatCard
          label="Critical Risks"
          value={metrics.openCriticalRisks ?? 0}
          helper="Open critical severity risks"
          icon={ShieldAlert}
          tone="danger"
        />
        <StatCard
          label="Unresolved Blockers"
          value={metrics.unresolvedBlockers ?? 0}
          helper="Active delivery blockers"
          icon={AlertTriangle}
          tone="danger"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Team Working Hours</h2>
            <Link to="/timesheets" className="text-xs font-medium text-primary hover:underline">
              Review timesheets
            </Link>
          </div>

          {teamHours.length === 0 ? (
            <p className="text-sm text-ink-secondary">No approved team hours recorded yet.</p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-md">
              {teamHours.map((item) => (
                <li
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <p className="font-medium text-ink">{item.name}</p>
                    <p className="text-xs text-ink-secondary">{item.timesheetCount} approved sheets</p>
                  </div>
                  <span className="rounded bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                    {item.approvedHours}h approved
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Upcoming Milestones</h2>
            <Link to="/milestones" className="text-xs font-medium text-primary hover:underline">
              View timeline
            </Link>
          </div>

          {upcomingMilestones.length === 0 ? (
            <p className="text-sm text-ink-secondary">No upcoming milestones in the next 14 days.</p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-md">
              {upcomingMilestones.map((ms) => (
                <li key={ms.id} className="px-3.5 py-2.5 flex items-center justify-between text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/milestones/${ms.id}`}
                      className="font-medium text-ink hover:text-primary truncate block"
                    >
                      {ms.name}
                    </Link>
                    <p className="text-xs text-ink-secondary truncate">
                      {ms.project?.name || 'Project'} · {ms.status}
                    </p>
                  </div>
                  <span className="text-xs text-ink-secondary shrink-0">
                    {formatProjectDate(ms.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function EmployeeOperationsWidgets({ employeeData }) {
  const metrics = employeeData?.metrics || {};
  const milestones = employeeData?.assignedMilestones || [];
  const blockers = employeeData?.personalOpenBlockers || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">My Time &amp; Submission</h2>
          <Link to="/timesheets" className="text-xs font-medium text-primary hover:underline">
            Open timesheet
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center pt-1">
          <div className="rounded border border-border bg-canvas p-3">
            <p className="text-lg font-semibold text-ink">{metrics.todayLoggedHours ?? 0}h</p>
            <p className="text-xs text-ink-secondary">Today</p>
          </div>
          <div className="rounded border border-border bg-canvas p-3">
            <p className="text-lg font-semibold text-ink">{metrics.weeklyLoggedHours ?? 0}h</p>
            <p className="text-xs text-ink-secondary">This Week</p>
          </div>
        </div>
        <p className="text-xs text-ink-secondary">
          Weekly sheet status:{' '}
          <strong className="text-ink capitalize">
            {metrics.timesheetSubmissionStatus || 'draft'}
          </strong>
        </p>
      </section>

      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Assigned Milestones</h2>
          <Link to="/milestones" className="text-xs font-medium text-primary hover:underline">
            All milestones
          </Link>
        </div>
        {milestones.length === 0 ? (
          <p className="text-sm text-ink-secondary">No active milestones assigned to you.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {milestones.map((ms) => (
              <li key={ms.id} className="px-3 py-2 flex items-center justify-between text-xs">
                <Link to={`/milestones/${ms.id}`} className="font-medium text-ink hover:text-primary truncate">
                  {ms.name}
                </Link>
                <span className="text-ink-secondary shrink-0">{formatProjectDate(ms.dueDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink">Personal Open Blockers</h2>
          <Link to="/risks" className="text-xs font-medium text-primary hover:underline">
            Risk register
          </Link>
        </div>
        {blockers.length === 0 ? (
          <p className="text-sm text-ink-secondary">No unresolved blockers assigned to you.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {blockers.map((b) => (
              <li key={b.id} className="px-3 py-2 flex items-center justify-between text-xs">
                <Link to={`/risks/${b.id}`} className="font-medium text-ink hover:text-primary truncate">
                  {b.title}
                </Link>
                <span className="capitalize text-red-700 font-medium shrink-0">{b.severity}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  const { user, isManager } = useAuth();

  const [data, setData] = useState(null);
  const [roleData, setRoleData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDashboard = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage('');

      try {
        const [baseData, roleSpecificData] = await Promise.all([
          getAllDashboardData(),
          isManager ? getManagerDashboard() : getEmployeeDashboard(),
        ]);
        setData(baseData);
        setRoleData(roleSpecificData || null);
      } catch (error) {
        setErrorMessage(getApiErrorMessage(error, 'Failed to load dashboard analytics.'));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [isManager]
  );

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const overview = data?.overview;
  const projectsData = data?.projectsData;
  const tasksData = data?.tasksData;
  const issuesData = data?.issuesData;
  const activities =
    (isManager ? roleData?.recentActivity : roleData?.myRecentActivity) ||
    data?.activities ||
    [];

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Welcome back, {user?.name || 'Developer'}
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {isManager
                ? 'Company-wide project operations, workforce workload, and delivery risk overview.'
                : 'Your assigned tasks, upcoming deadlines, active projects, and notifications.'}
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
            {isManager ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="Total Employees"
                  value={roleData?.metrics?.totalEmployees ?? 0}
                  helper={`${roleData?.metrics?.activeEmployees ?? 0} active workforce`}
                  icon={Users}
                />
                <StatCard
                  label="Active Projects"
                  value={roleData?.metrics?.activeProjects ?? overview?.activeProjects ?? 0}
                  helper={`${roleData?.metrics?.projectsAtRisk ?? 0} projects at risk`}
                  icon={AlertTriangle}
                  tone="accent"
                />
                <StatCard
                  label="Completed Tasks"
                  value={roleData?.metrics?.completedTasks ?? overview?.completedTasks ?? 0}
                  helper={`${roleData?.metrics?.overdueTasks ?? 0} overdue across projects`}
                  icon={CheckCircle2}
                />
                <StatCard
                  label="Open Critical Issues"
                  value={roleData?.metrics?.openCriticalIssues ?? overview?.criticalIssues ?? 0}
                  helper={`${overview?.openIssues ?? 0} open issues total`}
                  icon={Bug}
                  tone="danger"
                />
              </div>
            ) : (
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
                  helper={`${roleData?.metrics?.assignedTasksCount ?? 0} assigned to me`}
                  icon={ListTodo}
                  tone="accent"
                />
                <StatCard
                  label="Open Issues"
                  value={overview?.openIssues ?? 0}
                  helper={`${roleData?.metrics?.unreadNotificationsCount ?? 0} unread alerts`}
                  icon={Bell}
                  tone="danger"
                />
              </div>
            )}

            {isManager && roleData && (
              <>
                <ManagerWorkforceWidgets managerData={roleData} />
                <ManagerOperationsWidgets managerData={roleData} />
              </>
            )}

            {!isManager && roleData && <EmployeeOperationsWidgets employeeData={roleData} />}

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
                      {isManager ? 'Upcoming & Overdue Tasks' : 'My Deadlines & Assigned Work'}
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
                    tasks={
                      (!isManager && roleData?.overdueTasks) || tasksData?.overdueTasks || []
                    }
                    badgeLabel="Overdue"
                    isOverdue
                  />
                  <TaskDeadlineList
                    title="Due Within 7 Days"
                    emptyText="No upcoming deadlines this week."
                    tasks={
                      (!isManager && roleData?.tasksDueSoon) || tasksData?.dueSoonTasks || []
                    }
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
