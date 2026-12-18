export default function ChartContainer({
  title,
  subtitle = '',
  action = null,
  isEmpty = false,
  emptyText = 'No chart data available yet.',
  children,
  className = '',
}) {
  return (
    <section
      className={`bg-surface border border-border rounded-lg p-5 shadow-card flex flex-col ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-secondary">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      {isEmpty ? (
        <div className="flex-1 min-h-[120px] flex items-center justify-center rounded-md border border-dashed border-border bg-subtle/50 p-4 text-[13px] text-ink-secondary">
          {emptyText}
        </div>
      ) : (
        <div className="flex-1">{children}</div>
      )}
    </section>
  );
}
