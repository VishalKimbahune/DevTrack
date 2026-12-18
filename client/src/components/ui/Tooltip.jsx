export default function Tooltip({ content, children, className = '' }) {
  if (!content) return children;
  return (
    <span className={`relative group inline-flex items-center ${className}`} title={content}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block group-focus-within:block whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] font-medium text-surface shadow-elevated z-50"
      >
        {content}
      </span>
    </span>
  );
}
