import TaskDistribution from './TaskDistribution';

const PROJECT_STATUS_ROWS = [
  { key: 'active', label: 'Active', color: 'rgb(var(--color-primary))' },
  { key: 'planning', label: 'Planning', color: 'rgb(var(--color-warning))' },
  { key: 'on-hold', label: 'On Hold', color: 'rgb(var(--color-ink-muted))' },
  { key: 'completed', label: 'Completed', color: 'rgb(var(--color-teal))' },
];

export default function DashboardCharts({ tasksByStatus, tasksByPriority, projectsByStatus }) {
  const totalProjects = Object.values(projectsByStatus || {}).reduce(
    (sum, count) => sum + count,
    0
  );

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  let accumulatedLength = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      <div className="lg:col-span-2">
        <TaskDistribution tasksByStatus={tasksByStatus} tasksByPriority={tasksByPriority} />
      </div>

      <section className="bg-surface border border-border rounded-xl p-5 shadow-card space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Project Portfolio Status
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Portfolio distribution ({totalProjects} total)
          </p>
        </div>

        <div className="flex items-center gap-5 pt-1">
          <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 88 88" className="h-24 w-24 -rotate-90" aria-hidden="true">
              <circle
                cx="44"
                cy="44"
                r={radius}
                fill="none"
                stroke="rgb(var(--color-subtle))"
                strokeWidth="9"
              />
              {totalProjects > 0 &&
                PROJECT_STATUS_ROWS.map((row) => {
                  const count = projectsByStatus?.[row.key] || 0;
                  if (count === 0) return null;
                  const segLength = (count / totalProjects) * circumference;
                  const offset = -accumulatedLength;
                  accumulatedLength += segLength;
                  return (
                    <circle
                      key={row.key}
                      cx="44"
                      cy="44"
                      r={radius}
                      fill="none"
                      stroke={row.color}
                      strokeWidth="9"
                      strokeDasharray={`${segLength} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-base font-semibold text-ink tabular-nums">{totalProjects}</span>
              <span className="text-[10px] text-ink-secondary uppercase">Projects</span>
            </div>
          </div>

          <ul className="flex-1 space-y-2 min-w-0">
            {PROJECT_STATUS_ROWS.map((row) => {
              const count = projectsByStatus?.[row.key] || 0;
              const pct = totalProjects === 0 ? 0 : Math.round((count / totalProjects) * 100);
              return (
                <li key={row.key} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: row.color }}
                      aria-hidden="true"
                    />
                    <span>{row.label}</span>
                  </span>
                  <span className="text-ink-secondary tabular-nums">
                    {count} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
