import type { ReactNode } from 'react';
import { Dumbbell, SlidersHorizontal, Sun, Utensils } from 'lucide-react';

export type AppTab = 'hoy' | 'entreno' | 'nutricion' | 'ajustes';

export interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  headerRight?: ReactNode;
  children: ReactNode;
}

interface NavItem {
  id: AppTab;
  label: string;
  icon: typeof Sun;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'hoy', label: 'Hoy', icon: Sun },
  { id: 'entreno', label: 'Entreno', icon: Dumbbell },
  { id: 'nutricion', label: 'Nutrición', icon: Utensils },
  { id: 'ajustes', label: 'Ajustes', icon: SlidersHorizontal },
];

export function AppShell({
  activeTab,
  onTabChange,
  headerRight,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-sm pt-safe">
          <div className="flex h-14 items-center justify-between px-4">
            <span className="font-sans text-xl font-semibold tracking-[-0.02em] text-ink select-none">
              JasonFit
            </span>
            {headerRight && (
              <div className="flex items-center gap-2">{headerRight}</div>
            )}
          </div>
        </header>

        {/* Main scrollable view */}
        <main className="flex-1 px-4 pt-5 pb-28">{children}</main>
      </div>

      {/* Bottom navigation bar */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-40 pb-safe"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 bg-surface shadow-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={[
                  'min-h-[56px] min-w-[44px] flex flex-col items-center justify-center gap-1 px-2 py-2',
                  'transition-colors duration-150 select-none',
                  isActive ? 'text-terracotta' : 'text-stone hover:text-ink',
                ].join(' ')}
              >
                <Icon
                  className="h-5 w-5 shrink-0"
                  strokeWidth={isActive ? 2 : 1.75}
                  aria-hidden="true"
                />
                <span
                  className={[
                    'text-[11px] leading-none',
                    isActive ? 'font-semibold text-ink' : 'font-medium',
                  ].join(' ')}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
