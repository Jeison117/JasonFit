import { useId, type InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  unit?: string;
  hint?: string;
  error?: string;
  numeric?: boolean;
}

export function Input({
  label,
  unit,
  hint,
  error,
  numeric = false,
  id,
  className = '',
  'aria-describedby': ariaDescribedBy,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedByIds = [
    ariaDescribedBy,
    error ? errorId : hint ? hintId : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="w-full space-y-1">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-ink/90"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          className={[
            'w-full min-h-[44px] rounded-xl bg-surface px-3 py-2 text-base text-ink',
            'border transition-colors duration-150 placeholder:text-stone/70',
            error
              ? 'border-danger focus:border-danger'
              : 'border-[#62626C] focus:border-ink',
            'focus:outline-none disabled:bg-subtle disabled:text-stone disabled:cursor-not-allowed',
            numeric ? 'font-mono tabular-nums' : 'font-sans',
            unit ? (unit.length <= 2 ? 'pr-8' : 'pr-12') : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedByIds || undefined}
          {...props}
        />
        {unit && (
          <span className="pointer-events-none absolute right-3 text-xs font-mono text-stone select-none">
            {unit}
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-xs text-stone">
          {hint}
        </p>
      )}
    </div>
  );
}
