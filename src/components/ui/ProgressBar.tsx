export type ProgressTone =
  | 'terracotta'
  | 'ink'
  | 'protein'
  | 'carbs'
  | 'fat'
  | 'success'
  | 'danger';

export interface ProgressBarProps {
  value: number;
  max: number;
  tone?: ProgressTone;
  size?: 'sm' | 'md';
  label?: string;
  ariaLabel?: string;
  valueLabel?: string;
  className?: string;
}

const toneClasses: Record<ProgressTone, string> = {
  terracotta: 'bg-terracotta',
  ink: 'bg-ink',
  protein: 'bg-protein',
  carbs: 'bg-carbs',
  fat: 'bg-fat',
  success: 'bg-success',
  danger: 'bg-danger',
};

export function ProgressBar({
  value,
  max,
  tone = 'terracotta',
  size = 'md',
  label,
  ariaLabel,
  valueLabel,
  className = '',
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const percentage = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div className={['w-full space-y-1.5', className].filter(Boolean).join(' ')}>
      {(label || valueLabel) && (
        <div className="flex items-baseline justify-between gap-2 text-sm">
          {label && <span className="font-medium text-ink">{label}</span>}
          {valueLabel && (
            <span className="font-mono tabular-nums text-xs text-stone">
              {valueLabel}
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={Math.round(safeMax)}
        aria-label={ariaLabel ?? label}
        className={[
          'w-full overflow-hidden rounded-full bg-hairline',
          size === 'sm' ? 'h-1.5' : 'h-2',
        ].join(' ')}
      >
        <div
          className={[
            'h-full rounded-full transition-all duration-300 ease-out motion-reduce:transition-none',
            toneClasses[tone],
          ].join(' ')}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
