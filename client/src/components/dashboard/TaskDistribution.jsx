const STATUS_BAR_META = [
  { key: 'todo', label: 'To Do', colorClass: 'bg-ink-muted' },
  { key: 'in-progress', label: 'In Progress', colorClass: 'bg-primary' },
  { key: 'in-review', label: 'In Review', colorClass: 'bg-warning' },
  { key: 'done', label: 'Done', colorClass: 'bg-teal' },
];

const PRIORITY_BAR_META = [
  { key: 'urgent', label: 'Urgent', colorClass: 'bg-danger' },
  { key: 'high', label: 'High', colorClass: 'bg-warning' },
  { key: 'medium', label: 'Medium', colorClass: 'bg-primary' },
  { key: 'low', label: 'Low', colorClass: 'bg-ink-muted' },
];

function BarBreakdown({ title, items, counts }) {
  const total = Object.values(counts || {}).reduce((sum, count) => sum + count, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
          {title}
        </h3>
        <span className="text-xs text-ink-secondary tabular-nums">{total} total</span>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => {
          const count = counts?.[item.key] || 0;
          const widthPct = total === 0 ? 0 : Math.round((count / total) * 100);

          return (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink font-medium">{item.label}</span>
                <span className="text-ink-secondary tabular-nums">
                  {count} ({widthPct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                <div
                  className={`h-full rounded-full ${item.colorClass}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TaskDistribution({ tasksByStatus, tasksByPriority }) {
  return (
    <section
      aria-label="Task distribution chart"
      className="bg-surface border border-border rounded-lg p-5 shadow-card space-y-5 h-full"
    >
      <div>
        <h2 className="text-[15px] font-semibold text-ink">Task Distribution</h2>
        <p className="text-xs text-ink-secondary mt-0.5">
          Breakdown across workflow stages and priority levels
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <BarBreakdown title="By Status" items={STATUS_BAR_META} counts={tasksByStatus} />
        <BarBreakdown title="By Priority" items={PRIORITY_BAR_META} counts={tasksByPriority} />
      </div>
    </section>
  );
}
