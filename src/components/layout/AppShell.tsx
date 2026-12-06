import { useEffect, useState, type ReactNode } from 'react';
import { Dumbbell, RefreshCw, SlidersHorizontal, Sun, Utensils } from 'lucide-react';
import { clearAppCache } from '../../lib/cache';

export type AppTab = 'hoy' | 'entreno' | 'nutricion' | 'ajustes';

export interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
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
  children,
}: AppShellProps) {
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_r')) {
      url.searchParams.delete('_r');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleHardRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    clearAppCache();

    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (reg) => {
            await reg.update().catch(() => {});
            await reg.unregister().catch(() => {});
          })
        );
      }
    } catch {
      // Ignore cache API errors in restricted environments
    }

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('_r', String(Date.now()));
    window.location.replace(nextUrl.toString());
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-md pt-safe">
          <div className="flex h-14 items-center justify-between px-4">
            <span className="font-sans text-xl font-semibold tracking-[-0.02em] text-ink select-none">
              JasonFit
            </span>

            <button
              type="button"
              onClick={() => void handleHardRefresh()}
              disabled={refreshing}
              aria-label="Actualizar aplicación y limpiar caché"
              title="Actualizar aplicación"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle active:scale-[0.96] transition-all disabled:opacity-60"
            >
              <RefreshCw
                className={[
                  'h-4 w-4',
                  refreshing ? 'animate-spin text-terracotta' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </div>
        </header>

        {/* Main scrollable view */}
        <main className="flex-1 px-4 pt-5 pb-nav-safe">{children}</main>
      </div>

      {/* Bottom navigation bar */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-40 transform-gpu"
      >
        <div className="mx-auto max-w-md bg-surface shadow-nav pb-safe">
          <div className="grid grid-cols-4">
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
        </div>
      </nav>
    </div>
  );
}
