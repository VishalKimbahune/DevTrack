import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary: 'bg-primary text-white hover:bg-primary-hover border border-transparent shadow-xs',
  ink: 'bg-cta text-nav-text hover:bg-cta-hover border border-transparent shadow-xs',
  secondary: 'bg-surface text-ink border border-border shadow-xs hover:bg-hover',
  ghost: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-hover border border-transparent',
  danger: 'bg-danger-fill text-white hover:opacity-90 border border-transparent shadow-xs',
  'danger-outline':
    'bg-surface text-danger border border-danger/30 shadow-xs hover:bg-danger-soft',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-2.5 text-xs rounded-md',
  md: 'h-9 px-3.5 text-[14px] leading-5 rounded-lg',
  lg: 'h-10 px-4 text-sm rounded-lg',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-55 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}
