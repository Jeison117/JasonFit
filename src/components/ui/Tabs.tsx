import { useRef, type KeyboardEvent, type ReactNode } from 'react';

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
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  fullWidth = true,
  ariaLabel = 'Secciones',
  className = '',
}: TabsProps<T>) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (items.length === 0) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextItem = items[nextIndex];
    onChange(nextItem.value);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={[
        'inline-flex items-center rounded-xl bg-subtle p-1 gap-1',
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item, index) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={[
              'relative min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150',
              'inline-flex items-center justify-center gap-1.5 select-none',
              fullWidth ? 'flex-1' : '',
              isActive
                ? "bg-surface text-ink border border-hairline/80 after:content-[''] after:absolute after:bottom-1 after:left-3 after:right-3 after:h-[2px] after:rounded-full after:bg-terracotta"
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
