export default function Select({
  id,
  label,
  error,
  options = [],
  placeholder,
  children,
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
      <select
        id={id}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full h-9 rounded-lg border bg-surface px-3 text-[14px] leading-5 text-ink shadow-xs transition-[border-color,box-shadow] duration-150 focus:outline-none focus:ring-[3px] ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger/25'
            : 'border-border focus:border-border-strong focus:ring-focus/35'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {children}
      </select>
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
