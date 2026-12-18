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
        <label htmlFor={id} className="block text-[13px] font-medium text-ink-secondary mb-1.5">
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
          className={`w-full h-9 rounded-lg border bg-surface pl-8 pr-3 text-[14px] leading-5 text-ink shadow-xs transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-[3px] ${
            error
              ? 'border-danger focus:border-danger focus:ring-danger/25'
              : 'border-border focus:border-border-strong focus:ring-focus/35'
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
