import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'Nothing here yet',
  description = '',
  action = null,
  className = '',
}) {
  return (
    <div
      className={`bg-surface border border-border rounded-lg p-8 text-center shadow-card ${className}`}
    >
      <div className="mx-auto h-9 w-9 rounded-md bg-subtle border border-border flex items-center justify-center text-ink-secondary">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-[15px] font-semibold text-ink">{title}</h2>
      {description && (
        <p className="mt-1 text-[13px] text-ink-secondary max-w-md mx-auto">{description}</p>
      )}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
