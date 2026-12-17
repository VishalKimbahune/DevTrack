export default function StatCard({ label, value, helper, icon: Icon, tone = 'primary' }) {
  const iconStyle =
    tone === 'accent'
      ? 'bg-amber-50 text-amber-700'
      : tone === 'danger'
        ? 'bg-red-50 text-red-700'
        : 'bg-primary-soft text-primary';

  return (
    <div className="bg-surface border border-border rounded-lg p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold text-ink tabular-nums">{value}</p>
        </div>

        {Icon && (
          <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${iconStyle}`}>
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>

      {helper && <p className="mt-2 text-xs text-ink-secondary">{helper}</p>}
    </div>
  );
}
