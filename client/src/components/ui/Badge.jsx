const TONES = {
  neutral: 'bg-subtle text-ink-secondary border-border',
  primary: 'bg-primary-soft text-primary-ink border-primary/20',
  info: 'bg-primary-soft text-primary-ink border-primary/20',
  success: 'bg-teal-soft text-teal border-teal/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  danger: 'bg-danger-soft text-danger border-danger/25',
};

export default function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 border text-[11.5px] font-medium leading-[14px] ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}
