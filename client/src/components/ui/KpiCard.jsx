import { Link } from 'react-router-dom';

const TONE_META = {
  blue: {
    bar: 'bg-primary',
    dot: 'bg-primary',
    iconBg: 'bg-primary-soft text-primary-ink',
  },
  teal: {
    bar: 'bg-teal',
    dot: 'bg-teal',
    iconBg: 'bg-teal-soft text-teal',
  },
  warning: {
    bar: 'bg-warning',
    dot: 'bg-warning',
    iconBg: 'bg-warning-soft text-warning',
  },
  danger: {
    bar: 'bg-danger',
    dot: 'bg-danger',
    iconBg: 'bg-danger-soft text-danger',
  },
  neutral: {
    bar: 'bg-ink-muted',
    dot: 'bg-ink-muted',
    iconBg: 'bg-subtle text-ink-secondary',
  },
};

export default function KpiCard({
  label,
  value,
  helper = '',
  icon: Icon,
  tone = 'blue',
  to = '',
}) {
  const style = TONE_META[tone] || TONE_META.blue;

  const content = (
    <div
      className={`h-full bg-surface border border-border rounded-lg p-4 shadow-xs flex flex-col justify-between transition-[border-color,background-color] duration-150 ${
        to ? 'hover:border-border-strong hover:bg-hover/40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
            <p className="text-xs font-medium text-ink-secondary leading-snug">{label}</p>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${style.iconBg}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>

      {helper && (
        <p className="mt-2.5 pt-2 border-t border-border/80 text-[11.5px] text-ink-secondary leading-snug">
          {helper}
        </p>
      )}
    </div>
  );

  return to ? (
    <Link
      to={to}
      className="block h-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {content}
    </Link>
  ) : (
    content
  );
}
