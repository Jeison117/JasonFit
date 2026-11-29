import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'rounded-card border border-hairline bg-surface px-6 py-8 text-center',
        'flex flex-col items-center justify-center gap-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon && (
        <div className="text-stone" aria-hidden="true">
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-xs">
        <h3 className="font-sans text-xl font-semibold leading-snug text-ink tracking-[-0.02em]">
          {title}
        </h3>
        {description && (
          <p className="text-sm text-stone leading-relaxed">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
