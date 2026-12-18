export default function ProgressBar({
  value = 0,
  label = 'Progress',
  tone = 'primary',
  size = 'md',
  showPercent = false,
  className = '',
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const fillClass =
    tone === 'danger'
      ? 'bg-danger'
      : tone === 'warning'
        ? 'bg-warning'
        : tone === 'teal'
          ? 'bg-teal'
          : 'bg-primary';
  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2';

  return (
    <div className={className}>
      {showPercent && (
        <div className="flex items-center justify-between text-xs text-ink-secondary mb-1">
          <span>{label}</span>
          <span className="font-semibold text-ink tabular-nums">{clamped}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`w-full rounded-full bg-subtle overflow-hidden ${heightClass}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${fillClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
