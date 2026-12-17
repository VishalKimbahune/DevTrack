import TaskDistribution from './TaskDistribution';

const PROJECT_STATUS_ROWS = [
  { key: 'planning', label: 'Planning' },
  { key: 'active', label: 'Active' },
  { key: 'on-hold', label: 'On Hold' },
  { key: 'completed', label: 'Completed' },
];

export default function DashboardCharts({ tasksByStatus, tasksByPriority, projectsByStatus }) {
  const totalProjects = Object.values(projectsByStatus || {}).reduce(
    (sum, count) => sum + count,
    0
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <TaskDistribution tasksByStatus={tasksByStatus} tasksByPriority={tasksByPriority} />
      </div>

      <section className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Projects by Status</h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Portfolio distribution ({totalProjects} total)
          </p>
        </div>

        <ul className="space-y-3 pt-1">
          {PROJECT_STATUS_ROWS.map((row) => {
            const count = projectsByStatus?.[row.key] || 0;
            const pct = totalProjects === 0 ? 0 : Math.round((count / totalProjects) * 100);
            return (
              <li key={row.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">{row.label}</span>
                  <span className="text-ink-secondary tabular-nums">{count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-sidebar overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
