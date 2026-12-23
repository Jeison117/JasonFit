import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-[#0B0B0C] hover:bg-ink/90 active:bg-ink/85 disabled:bg-ink/40',
  accent:
    'bg-terracotta text-[#0B0B0C] font-semibold hover:bg-terracotta/90 active:bg-terracotta/85 disabled:bg-terracotta/40',
  secondary:
    'bg-surface text-ink border border-hairline hover:bg-subtle active:bg-subtle/80 disabled:opacity-50',
  ghost:
    'bg-transparent text-ink hover:bg-subtle active:bg-subtle/80 disabled:opacity-40',
  danger:
    'bg-danger text-[#0B0B0C] font-semibold hover:bg-danger/90 active:bg-danger/85 disabled:bg-danger/40',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3.5 text-sm rounded-xl gap-1.5',
  md: 'min-h-[46px] px-4 text-sm font-medium rounded-xl gap-2',
  lg: 'min-h-[52px] px-5 text-base font-medium rounded-card gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={[
        'inline-flex items-center justify-center font-sans font-medium transition-all duration-150 select-none active:scale-[0.98]',
        'disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>
      )}
      {children && <span>{children}</span>}
      {!loading && rightIcon && (
        <span className="shrink-0 inline-flex">{rightIcon}</span>
      )}
    </button>
  );
}
