import { AlertCircle } from 'lucide-react';
import Button from './Button';

export default function ErrorState({
  message = 'Something went wrong while loading this data.',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`bg-danger-soft border border-danger/30 rounded-lg p-4 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-2.5 text-[13.5px] text-danger">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="self-start sm:self-auto">
          Retry
        </Button>
      )}
    </div>
  );
}
