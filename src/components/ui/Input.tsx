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
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-ink"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <input
          id={inputId}
          className={[
            'w-full min-h-[46px] rounded-xl bg-surface px-3.5 py-2.5 text-base text-ink',
            'border transition-colors duration-150 placeholder:text-stone/70',
            error
              ? 'border-danger focus:border-danger'
              : 'border-hairline focus:border-ink',
            'focus:outline-none disabled:bg-subtle disabled:text-stone disabled:cursor-not-allowed',
            numeric ? 'font-mono tabular-nums' : 'font-sans',
            unit ? (unit.length <= 2 ? 'pr-8' : 'pr-12') : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        />
        {unit && (
          <span className="pointer-events-none absolute right-3.5 text-xs font-mono text-stone select-none">
            {unit}
          </span>
        )}
      </div>
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-stone">{hint}</p>}
    </div>
  );
}
