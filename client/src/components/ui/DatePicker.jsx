import { Calendar } from 'lucide-react';

export default function DatePicker({
  id,
  label,
  error,
  className = '',
  containerClassName = '',
  ...props
}) {
  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        <Calendar
          className="h-3.5 w-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id={id}
          type="date"
          aria-invalid={error ? 'true' : undefined}
          className={`w-full h-9 rounded-md border bg-surface pl-8 pr-3 text-[13.5px] text-ink focus:outline-none focus:ring-1 ${
            error
              ? 'border-danger focus:border-danger focus:ring-danger'
              : 'border-border focus:border-primary focus:ring-primary'
          } ${className}`}
          {...props}
        />
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
