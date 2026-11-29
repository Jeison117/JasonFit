import type { ReactNode } from 'react';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  badge?: string | number;
  icon?: ReactNode;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  fullWidth = true,
  className = '',
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={[
        'inline-flex items-center rounded-xl bg-subtle p-1 gap-1',
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={[
              'min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150',
              'inline-flex items-center justify-center gap-1.5 select-none',
              fullWidth ? 'flex-1' : '',
              isActive
                ? 'bg-surface text-ink border border-hairline/80'
                : 'text-stone hover:text-ink',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {item.icon && <span className="shrink-0 inline-flex">{item.icon}</span>}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && (
              <span
                className={[
                  'font-mono tabular-nums text-xs px-1.5 py-0.5 rounded-md',
                  isActive ? 'bg-subtle text-ink' : 'text-stone',
                ].join(' ')}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
