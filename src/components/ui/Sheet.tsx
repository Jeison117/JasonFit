import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: SheetProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[2px] animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet container */}
      <div className="relative z-10 w-full max-w-md bg-surface rounded-t-sheet shadow-sheet flex flex-col max-h-[90dvh] pb-safe animate-sheet-up">
        {/* Drag indicator */}
        <div className="flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="h-1 w-9 rounded-full bg-hairline" />
        </div>

        {/* Sticky header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3.5 border-b border-hairline shrink-0">
          <div className="min-w-0">
            <h2 className="font-sans text-xl font-semibold leading-tight text-ink tracking-[-0.02em]">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-stone">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Optional footer */}
        {footer && (
          <div className="px-5 py-3.5 border-t border-hairline bg-surface shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
