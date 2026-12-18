import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bug,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flag,
  FolderKanban,
  ListTodo,
  Play,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell';
import DashboardCharts from '../components/dashboard/DashboardCharts';
import IssueSummary from '../components/dashboard/IssueSummary';
import ProjectProgress from '../components/dashboard/ProjectProgress';
import RecentActivity from '../components/dashboard/RecentActivity';
import StatCard from '../components/dashboard/StatCard';
import { formatProjectDate } from '../components/projects/projectMeta';
import { TaskPriorityBadge } from '../components/tasks/taskMeta';
import {
  Avatar,
  Badge,
  Button,
  ChartContainer,
  DataTable,
  ErrorState,
  PageHeader,
  ProgressBar,
  SkeletonBlock,
} from '../components/ui';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  getAllDashboardData,
  getEmployeeDashboard,
  getManagerDashboard,
} from '../services/dashboardService';
import { listProjects } from '../services/projectService';
import { getMyTimesheet } from '../services/timesheetService';

function DashboardSkeleton() {
  return (
    <div aria-label="Loading dashboard" className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((item) => (
          <div
            key={item}
            className="bg-surface border border-border rounded-lg p-4 shadow-card space-y-3"
          >
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-7 w-16" />
            <SkeletonBlock className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-surface border border-border rounded-lg p-5 shadow-card h-52 animate-pulse" />
        <div className="bg-surface border border-border rounded-lg p-5 shadow-card h-52 animate-pulse" />
      </div>
    </div>
  );
}

function formatElapsedSeconds(startIso) {
  if (!startIso) return '00:00:00';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(startIso).getTime()) / 1000));
  const hrs = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const secs = String(diffSec % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function formatTodayHeader() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function TaskDeadlineList({ title, emptyText, tasks, badgeLabel, isOverdue = false }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
          {title}
        </h3>
        <span className="text-xs text-ink-secondary tabular-nums">{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-[13px] text-ink-secondary border border-dashed border-border rounded-md p-4 bg-subtle/40">
          {emptyText}
        </p>
      ) : (
        <ul className="divide-y divide-border border border-border rounded-md">
          {tasks.slice(0, 5).map((task) => (
            <li key={task.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <Link
                  to={task.project?.id ? `/projects/${task.project.id}/tasks` : '/tasks'}
                  className="text-[13px] font-medium text-ink hover:text-primary truncate block"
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
                <Badge tone={isOverdue ? 'danger' : 'warning'}>
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>{task.dueDate ? formatProjectDate(task.dueDate) : badgeLabel}</span>
                </Badge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ManagerAnalyticsStrip({ managerData }) {
  const departments = managerData?.departmentWorkload || [];
  const employees = managerData?.employeeWorkload || [];
  const maxEmployeeTasks = Math.max(
    1,
    ...employees.map((e) => (e.openTasks || 0) + (e.completedTasks || 0))
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Employee Workload</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Active vs. completed task allocation across contributors
            </p>
          </div>
          <Link to="/employees" className="text-xs font-medium text-primary hover:underline">
            Directory
          </Link>
        </div>

        {employees.length === 0 ? (
          <p className="text-[13px] text-ink-secondary">No active employees found.</p>
        ) : (
          <ul className="space-y-3">
            {employees.slice(0, 6).map((emp) => {
              const openPct = Math.round(((emp.openTasks || 0) / maxEmployeeTasks) * 100);
              const donePct = Math.round(((emp.completedTasks || 0) / maxEmployeeTasks) * 100);
              return (
                <li key={emp.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={emp.name} size="xs" />
                      <div className="min-w-0">
                        <Link
                          to={`/employees/${emp.id}`}
                          className="font-medium text-ink hover:text-primary truncate block"
                        >
                          {emp.name}
                        </Link>
                        <p className="text-[11px] text-ink-secondary truncate">
                          {emp.designation || emp.role}
                        </p>
                      </div>
                    </div>
                    <span className="text-ink-secondary tabular-nums shrink-0">
                      {emp.openTasks} open · {emp.completedTasks} done
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden flex">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${openPct}%` }}
                      title={`${emp.openTasks} open`}
                    />
                    <div
                      className="h-full bg-teal"
                      style={{ width: `${donePct}%` }}
                      title={`${emp.completedTasks} completed`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Department Workload</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Headcount and open deliverables per functional unit
            </p>
          </div>
          <Link to="/teams" className="text-xs font-medium text-primary hover:underline">
            Manage
          </Link>
        </div>

        {departments.length === 0 ? (
          <p className="text-[13px] text-ink-secondary">No active departments configured.</p>
        ) : (
          <ul className="divide-y divide-border border border-border rounded-md">
            {departments.map((dept) => (
              <li key={dept.id} className="px-3.5 py-2.5 flex items-center justify-between text-sm">
                <div>
                  <p className="text-[13.5px] font-medium text-ink">{dept.name}</p>
                  <p className="text-xs text-ink-secondary">{dept.employeeCount} employees</p>
                </div>
                <Badge tone="primary">{dept.openTasksCount} open tasks</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ManagerProjectOperationsTable({
  managerData,
  projectsList,
  overviewProjects,
  healthFilter,
  onHealthFilterChange,
}) {
  const navigate = useNavigate();
  const projectHealth = managerData?.projectHealth || [];

  const mergedProjects = useMemo(() => {
    const metaById = new Map();
    for (const p of projectsList || []) {
      metaById.set(p.id, p);
    }
    const overviewById = new Map();
    for (const p of overviewProjects || []) {
      overviewById.set(p.id, p);
    }

    return projectHealth.map((item) => {
      const meta = metaById.get(item.id);
      const ov = overviewById.get(item.id);
      const totalTasks = item.totalTasks ?? ov?.totalTasks ?? 0;
      const completedTasks = item.completedTasks ?? ov?.completedTasks ?? 0;
      return {
        ...item,
        ownerName: meta?.owner?.name || 'Assigned Owner',
        dueDate: meta?.dueDate || null,
        totalTasks,
        completedTasks,
        healthStatus: item.healthStatus || 'on-track',
      };
    });
  }, [projectHealth, projectsList, overviewProjects]);

  const filtered = useMemo(() => {
    if (!healthFilter || healthFilter === 'all') return mergedProjects;
    return mergedProjects.filter((p) => p.healthStatus === healthFilter);
  }, [mergedProjects, healthFilter]);

  return (
    <section className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-semibold text-ink">Project Health</h2>
          <p className="text-xs text-ink-secondary">
            Delivery progress, overdue task counts, and critical issue exposure across active projects
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter project health"
            value={healthFilter}
            onChange={(e) => onHealthFilterChange(e.target.value)}
            className="h-8 rounded-md border border-border bg-surface px-2.5 text-xs text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">All health states</option>
            <option value="at-risk">At Risk</option>
            <option value="on-track">On Track</option>
            <option value="completed">Completed</option>
          </select>
          <Link to="/projects" className="text-xs font-medium text-primary hover:underline px-1">
            All projects
          </Link>
        </div>
      </div>

      <DataTable
        ariaLabel="Project operations overview table"
        rows={filtered}
        onRowClick={(proj) => navigate(`/projects/${proj.id}`)}
        emptyIcon={FolderKanban}
        emptyTitle="No matching projects"
        emptyDescription="Adjust the health filter or create a new project."
        columns={[
          {
            key: 'name',
            label: 'Project',
            sortable: true,
            render: (proj) => (
              <div className="min-w-0">
                <Link
                  to={`/projects/${proj.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="font-medium text-ink hover:text-primary block truncate"
                >
                  {proj.name}
                </Link>
                <span className="text-[11.5px] text-ink-secondary">
                  {proj.overdueTasks} overdue · {proj.openCriticalIssues} critical
                </span>
              </div>
            ),
          },
          {
            key: 'ownerName',
            label: 'Owner',
            sortable: true,
            render: (proj) => (
              <span className="text-xs text-ink-secondary">{proj.ownerName}</span>
            ),
          },
          {
            key: 'progressPercentage',
            label: 'Progress',
            sortable: true,
            render: (proj) => (
              <div className="w-32">
                <ProgressBar
                  value={proj.progressPercentage || 0}
                  label={`${proj.name} completion`}
                  tone={proj.healthStatus === 'at-risk' ? 'danger' : proj.healthStatus === 'completed' ? 'teal' : 'primary'}
                  size="sm"
                  showPercent
                />
              </div>
            ),
          },
          {
            key: 'completedTasks',
            label: 'Task Completion',
            sortable: true,
            render: (proj) => (
              <span className="text-xs text-ink-secondary tabular-nums">
                {proj.completedTasks} / {proj.totalTasks} done
              </span>
            ),
          },
          {
            key: 'healthStatus',
            label: 'Health',
            sortable: true,
            render: (proj) => (
              <Badge
                tone={
                  proj.healthStatus === 'at-risk'
                    ? 'danger'
                    : proj.healthStatus === 'completed'
                      ? 'success'
                      : 'primary'
                }
                className="capitalize"
              >
                {proj.healthStatus}
              </Badge>
            ),
          },
          {
            key: 'dueDate',
            label: 'Target Date',
            sortable: true,
            render: (proj) => (
              <span className="text-xs text-ink-secondary whitespace-nowrap">
                {formatProjectDate(proj.dueDate)}
              </span>
            ),
          },
          {
            key: 'action',
            label: 'Action',
            align: 'right',
            render: (proj) => (
              <Link
                to={`/projects/${proj.id}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ),
          },
        ]}
      />
    </section>
  );
}

function ManagerRiskAndWorkforceSection({ managerData }) {
  const metrics = managerData?.metrics || {};
  const teamHours = managerData?.teamWorkingHoursSummary || [];
  const upcomingMilestones = managerData?.upcomingMilestones || [];
  const maxHours = Math.max(1, ...teamHours.map((item) => Number(item.approvedHours) || 0));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending Approvals"
          value={metrics.pendingTimesheetApprovals ?? 0}
          helper={`${metrics.totalApprovedHours ?? 0}h approved overall`}
          icon={Clock}
          tone="accent"
          to="/timesheets"
        />
        <StatCard
          label="Upcoming Milestones"
          value={metrics.upcomingMilestonesCount ?? 0}
          helper={`${metrics.overdueMilestonesCount ?? 0} overdue milestones`}
          icon={Flag}
          tone="primary"
          to="/milestones"
        />
        <StatCard
          label="Critical Risks"
          value={metrics.openCriticalRisks ?? 0}
          helper="Open critical severity risks"
          icon={ShieldAlert}
          tone="danger"
          to="/risks"
        />
        <StatCard
          label="Unresolved Blockers"
          value={metrics.unresolvedBlockers ?? 0}
          helper="Active delivery blockers"
          icon={AlertTriangle}
          tone="danger"
          to="/risks"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartContainer
          title="Team Working Hours"
          subtitle="Approved weekly & cumulative team hours"
          isEmpty={teamHours.length === 0}
          emptyText="No approved team hours recorded yet."
          action={
            <Link to="/timesheets" className="text-xs font-medium text-primary hover:underline">
              Review timesheets
            </Link>
          }
        >
          <ul className="space-y-3">
            {teamHours.map((item) => {
              const widthPct = Math.round(((Number(item.approvedHours) || 0) / maxHours) * 100);
              return (
                <li key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={item.name} size="xs" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-ink truncate">{item.name}</p>
                        <p className="text-[11px] text-ink-secondary">
                          {item.timesheetCount} approved sheets
                        </p>
                      </div>
                    </div>
                    <Badge tone="success" className="shrink-0">
                      {item.approvedHours}h approved
                    </Badge>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </ChartContainer>

        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Upcoming Milestones</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Target checkpoints in the next 14 days ({metrics.overdueMilestonesCount ?? 0} overdue)
              </p>
            </div>
            <Link to="/milestones" className="text-xs font-medium text-primary hover:underline">
              View timeline
            </Link>
          </div>

          {upcomingMilestones.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">
              No upcoming milestones in the next 14 days.
            </p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-md">
              {upcomingMilestones.map((ms) => (
                <li
                  key={ms.id}
                  className="px-3.5 py-2.5 flex items-center justify-between text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/milestones/${ms.id}`}
                      className="text-[13px] font-medium text-ink hover:text-primary truncate block"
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

function EmployeeOperationsWidgets({ employeeData, runningTimer }) {
  const metrics = employeeData?.metrics || {};
  const milestones = employeeData?.assignedMilestones || [];
  const blockers = employeeData?.personalOpenBlockers || [];
  const assignedTasks = employeeData?.myAssignedTasks || [];
  const [elapsed, setElapsed] = useState(() =>
    runningTimer?.startTime ? formatElapsedSeconds(runningTimer.startTime) : '00:00:00'
  );

  useEffect(() => {
    if (!runningTimer?.startTime) return undefined;
    setElapsed(formatElapsedSeconds(runningTimer.startTime));
    const timerId = window.setInterval(() => {
      setElapsed(formatElapsedSeconds(runningTimer.startTime));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [runningTimer?.startTime]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">My Time &amp; Submission</h2>
            <Link to="/timesheets" className="text-xs font-medium text-primary hover:underline">
              Open timesheet
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 text-center pt-1">
            <div className="rounded-md border border-border bg-subtle/50 p-3">
              <p className="text-lg font-semibold text-ink tabular-nums">
                {metrics.todayLoggedHours ?? 0}h
              </p>
              <p className="text-xs text-ink-secondary">Today</p>
            </div>
            <div className="rounded-md border border-border bg-subtle/50 p-3">
              <p className="text-lg font-semibold text-ink tabular-nums">
                {metrics.weeklyLoggedHours ?? 0}h
              </p>
              <p className="text-xs text-ink-secondary">This Week</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-secondary pt-1">
            <span>
              Weekly sheet status:{' '}
              <strong className="text-ink capitalize">
                {metrics.timesheetSubmissionStatus || 'draft'}
              </strong>
            </span>
          </div>

          {runningTimer ? (
            <div className="rounded-md border border-primary/30 bg-primary-soft px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary inline-flex items-center gap-1">
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Timer running</span>
                </p>
                <p className="text-[11px] text-ink-secondary truncate">
                  {runningTimer.description || runningTimer.project?.name || 'Active session'}
                </p>
              </div>
              <Link
                to="/timesheets"
                className="font-mono text-xs font-semibold text-ink hover:text-primary shrink-0"
              >
                {elapsed}
              </Link>
            </div>
          ) : (
            <Link
              to="/timesheets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Start work timer in Timesheets</span>
            </Link>
          )}
        </section>

        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Assigned Milestones</h2>
            <Link to="/milestones" className="text-xs font-medium text-primary hover:underline">
              All milestones
            </Link>
          </div>
          {milestones.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">No active milestones assigned to you.</p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-md">
              {milestones.map((ms) => (
                <li key={ms.id} className="px-3 py-2 flex items-center justify-between text-xs">
                  <Link
                    to={`/milestones/${ms.id}`}
                    className="font-medium text-ink hover:text-primary truncate"
                  >
                    {ms.name}
                  </Link>
                  <span className="text-ink-secondary shrink-0">
                    {formatProjectDate(ms.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-ink">Personal Open Blockers</h2>
            <Link to="/risks" className="text-xs font-medium text-primary hover:underline">
              Risk register
            </Link>
          </div>
          {blockers.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">No unresolved blockers assigned to you.</p>
          ) : (
            <ul className="divide-y divide-border border border-border rounded-md">
              {blockers.map((b) => (
                <li key={b.id} className="px-3 py-2 flex items-center justify-between text-xs">
                  <Link
                    to={`/risks/${b.id}`}
                    className="font-medium text-ink hover:text-primary truncate"
                  >
                    {b.title}
                  </Link>
                  <Badge tone="danger" className="capitalize shrink-0">
                    {b.severity}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {assignedTasks.length > 0 && (
        <section className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">My Assigned Tasks</h2>
              <p className="text-xs text-ink-secondary mt-0.5">
                Active work items assigned to you across accessible projects
              </p>
            </div>
            <Link to="/tasks" className="text-xs font-medium text-primary hover:underline">
              Open task board
            </Link>
          </div>
          <ul className="divide-y divide-border border border-border rounded-md">
            {assignedTasks.slice(0, 6).map((task) => (
              <li key={task.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={task.project?.id ? `/projects/${task.project.id}/tasks` : '/tasks'}
                    className="text-[13.5px] font-medium text-ink hover:text-primary truncate block"
                  >
                    {task.title}
                  </Link>
                  <p className="text-xs text-ink-secondary truncate">
                    {task.project?.name || 'Project'} · {task.status}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <TaskPriorityBadge priority={task.priority} />
                  {task.dueDate && (
                    <span className="text-xs text-ink-secondary">
                      {formatProjectDate(task.dueDate)}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, isManager } = useAuth();

  const [data, setData] = useState(null);
  const [roleData, setRoleData] = useState(null);
  const [projectsList, setProjectsList] = useState([]);
  const [runningTimer, setRunningTimer] = useState(null);
  const [healthFilter, setHealthFilter] = useState('all');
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

        if (isManager && typeof listProjects === 'function') {
          try {
            listProjects({ limit: 30 })
              .then((res) => setProjectsList(res?.projects || []))
              .catch(() => setProjectsList([]));
          } catch {
            setProjectsList([]);
          }
        }

        if (!isManager && typeof getMyTimesheet === 'function') {
          try {
            getMyTimesheet()
              .then((mySheet) => setRunningTimer(mySheet?.runningTimer || null))
              .catch(() => setRunningTimer(null));
          } catch {
            setRunningTimer(null);
          }
        } else {
          setRunningTimer(null);
        }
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
      <div className="max-w-[1440px] mx-auto space-y-5">
        <PageHeader
          title={`Welcome back, ${user?.name || 'Developer'}`}
          description={
            isManager
              ? `${formatTodayHeader()} · Company-wide operations, project delivery health, and workforce capacity.`
              : `${formatTodayHeader()} · Assigned deliverables, upcoming deadlines, and personal time logs.`
          }
          actions={
            <Button
              variant="secondary"
              size="sm"
              disabled={isLoading || isRefreshing}
              onClick={() => loadDashboard(true)}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-ink-secondary ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </Button>
          }
        />

        {isLoading ? (
          <DashboardSkeleton />
        ) : errorMessage ? (
          <ErrorState message={errorMessage} onRetry={() => loadDashboard(false)} />
        ) : (
          <>
            {/* B. Compact KPI Strip */}
            {isManager ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                  label="Total Employees"
                  value={roleData?.metrics?.totalEmployees ?? 0}
                  helper={`${roleData?.metrics?.activeEmployees ?? 0} active workforce`}
                  icon={Users}
                  tone="primary"
                  to="/employees"
                />
                <StatCard
                  label="Active Projects"
                  value={roleData?.metrics?.activeProjects ?? overview?.activeProjects ?? 0}
                  helper={`${roleData?.metrics?.projectsAtRisk ?? 0} projects at risk`}
                  icon={AlertTriangle}
                  tone="accent"
                  to="/projects"
                />
                <StatCard
                  label="Completed Projects"
                  value={overview?.completedProjects ?? 0}
                  helper={`${overview?.inProgressTasks ?? 0} tasks in progress`}
                  icon={FolderKanban}
                  tone="success"
                  to="/projects"
                />
                <StatCard
                  label="Completed Tasks"
                  value={roleData?.metrics?.completedTasks ?? overview?.completedTasks ?? 0}
                  helper={`${roleData?.metrics?.overdueTasks ?? 0} overdue across projects`}
                  icon={CheckCircle2}
                  tone="success"
                  to="/tasks"
                />
                <StatCard
                  label="Open Critical Issues"
                  value={roleData?.metrics?.openCriticalIssues ?? overview?.criticalIssues ?? 0}
                  helper={`${overview?.openIssues ?? 0} open issues total`}
                  icon={Bug}
                  tone="danger"
                  to="/issues"
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label="Total Projects"
                  value={overview?.totalProjects ?? 0}
                  helper={`${overview?.activeProjects ?? 0} active · ${overview?.completedProjects ?? 0} completed`}
                  icon={FolderKanban}
                  tone="primary"
                  to="/projects"
                />
                <StatCard
                  label="Task Completion"
                  value={`${overview?.taskCompletionPercentage ?? 0}%`}
                  helper={`${overview?.completedTasks ?? 0} of ${overview?.totalTasks ?? 0} tasks done`}
                  icon={CheckCircle2}
                  tone="success"
                  to="/tasks"
                />
                <StatCard
                  label="Pending Tasks"
                  value={overview?.pendingTasks ?? 0}
                  helper={`${roleData?.metrics?.assignedTasksCount ?? 0} assigned to me`}
                  icon={ListTodo}
                  tone="accent"
                  to="/tasks"
                />
                <StatCard
                  label="Open Issues"
                  value={overview?.openIssues ?? 0}
                  helper={`${roleData?.metrics?.unreadNotificationsCount ?? 0} unread alerts`}
                  icon={Bell}
                  tone="danger"
                  to="/issues"
                />
              </div>
            )}

            {/* C. Main Analytics & Workforce */}
            <DashboardCharts
              tasksByStatus={tasksData?.tasksByStatus}
              tasksByPriority={tasksData?.tasksByPriority}
              projectsByStatus={projectsData?.projectsByStatus}
            />

            {isManager && roleData && (
              <>
                <ManagerAnalyticsStrip managerData={roleData} />
                <ManagerProjectOperationsTable
                  managerData={roleData}
                  projectsList={projectsList}
                  overviewProjects={projectsData?.projects}
                  healthFilter={healthFilter}
                  onHealthFilterChange={setHealthFilter}
                />
                <ManagerRiskAndWorkforceSection managerData={roleData} />
              </>
            )}

            {!isManager && roleData && (
              <EmployeeOperationsWidgets employeeData={roleData} runningTimer={runningTimer} />
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <ProjectProgress projects={projectsData?.projects || []} />
              <IssueSummary
                issuesBySeverity={issuesData?.issuesBySeverity}
                resolutionSummary={issuesData?.resolutionSummary}
                criticalAndHighIssues={issuesData?.criticalAndHighIssues || []}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className="lg:col-span-2 bg-surface border border-border rounded-lg p-5 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="text-[15px] font-semibold text-ink">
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
