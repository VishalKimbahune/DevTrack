const STATUS_BAR_META = [
  { key: 'todo', label: 'To Do', colorClass: 'bg-ink-secondary/60' },
  { key: 'in-progress', label: 'In Progress', colorClass: 'bg-accent' },
  { key: 'in-review', label: 'In Review', colorClass: 'bg-primary/65' },
  { key: 'done', label: 'Done', colorClass: 'bg-primary' },
];

const PRIORITY_BAR_META = [
  { key: 'urgent', label: 'Urgent', colorClass: 'bg-red-600' },
  { key: 'high', label: 'High', colorClass: 'bg-accent' },
  { key: 'medium', label: 'Medium', colorClass: 'bg-primary' },
  { key: 'low', label: 'Low', colorClass: 'bg-ink-secondary/60' },
];

function BarBreakdown({ title, items, counts }) {
  const total = Object.values(counts || {}).reduce((sum, count) => sum + count, 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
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
              <div className="h-2 w-full rounded-full bg-sidebar overflow-hidden">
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
      className="bg-surface border border-border rounded-lg p-6 shadow-card space-y-6"
    >
      <div>
        <h2 className="text-base font-semibold text-ink">Task Distribution</h2>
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
