import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Loader2, Trash2, RefreshCw } from 'lucide-react';

export interface PhotoUploadProps {
  value?: string | null;
  onFileSelect: (file: File) => void | Promise<void>;
  onRemove?: () => void;
  loading?: boolean;
  label?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export function PhotoUpload({
  value,
  onFileSelect,
  onRemove,
  loading = false,
  label = 'Foto',
  hint = 'PNG, JPG o WEBP',
  error,
  disabled = false,
  compact = false,
  className = '',
}: PhotoUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
      }
    };
  }, [localPreview]);

  const previewUrl = value ?? (error ? null : localPreview);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (localPreview) {
      URL.revokeObjectURL(localPreview);
    }
    const objectUrl = URL.createObjectURL(file);
    setLocalPreview(objectUrl);

    void onFileSelect(file);
    event.target.value = '';
  };

  const handleRemove = () => {
    if (localPreview) {
      URL.revokeObjectURL(localPreview);
      setLocalPreview(null);
    }
    onRemove?.();
  };

  const triggerPicker = () => {
    if (!disabled && !loading) {
      inputRef.current?.click();
    }
  };

  return (
    <div
      className={['w-full', compact ? 'space-y-1' : 'space-y-1.5', className]
        .filter(Boolean)
        .join(' ')}
    >
      {label && (
        <label
          htmlFor={inputId}
          className={
            compact
              ? 'block text-xs font-medium text-ink/90'
              : 'block text-sm font-medium text-ink'
          }
        >
          {label}
        </label>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        onChange={handleChange}
        disabled={disabled || loading}
        className="sr-only"
      />

      {compact ? (
        previewUrl ? (
          <div className="rounded-xl border border-hairline bg-subtle/40 p-2 flex items-center gap-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-hairline bg-subtle">
              <img
                src={previewUrl}
                alt={label}
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                </div>
              )}
            </div>
            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={triggerPicker}
                disabled={disabled || loading}
                className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-xs font-medium text-ink hover:bg-subtle transition-colors disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cambiar</span>
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={disabled || loading}
                  className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-xs font-medium text-danger hover:bg-subtle transition-colors disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Quitar</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={triggerPicker}
            disabled={disabled || loading}
            className={[
              'w-full min-h-[52px] rounded-xl border border-dashed px-3 py-2',
              'flex items-center gap-3 text-left transition-colors',
              error
                ? 'border-danger bg-surface'
                : 'border-hairline bg-subtle/60 hover:bg-subtle hover:border-stone/50',
              'disabled:opacity-50 disabled:cursor-not-allowed',
            ].join(' ')}
          >
            {loading ? (
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-stone" />
            ) : (
              <Camera className="h-5 w-5 shrink-0 text-stone" strokeWidth={1.75} />
            )}
            <span className="text-sm font-medium text-ink">
              {loading ? 'Subiendo imagen…' : 'Subir foto'}
            </span>
            {hint && (
              <span className="ml-auto text-xs text-stone truncate">{hint}</span>
            )}
          </button>
        )
      ) : previewUrl ? (
        <div className="relative overflow-hidden rounded-card border border-hairline bg-subtle">
          <img
            src={previewUrl}
            alt={label}
            width={400}
            height={176}
            loading="lazy"
            decoding="async"
            className="h-44 w-full object-cover"
          />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            </div>
          )}
          <div className="flex items-center justify-end gap-2 border-t border-hairline bg-surface px-3 py-2">
            <button
              type="button"
              onClick={triggerPicker}
              disabled={disabled || loading}
              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-ink hover:bg-subtle transition-colors disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              <span>Cambiar</span>
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={disabled || loading}
                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-danger hover:bg-subtle transition-colors disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                <span>Quitar</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={triggerPicker}
          disabled={disabled || loading}
          className={[
            'w-full min-h-[104px] rounded-card border border-dashed px-4 py-5',
            'flex flex-col items-center justify-center gap-1.5 text-center transition-colors',
            error
              ? 'border-danger bg-surface'
              : 'border-hairline bg-subtle/60 hover:bg-subtle hover:border-stone/50',
            'disabled:opacity-50 disabled:cursor-not-allowed',
          ].join(' ')}
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-stone" />
          ) : (
            <Camera className="h-5 w-5 text-stone" strokeWidth={1.75} />
          )}
          <span className="text-sm font-medium text-ink">
            {loading ? 'Subiendo imagen…' : 'Subir foto'}
          </span>
          {hint && <span className="text-xs text-stone">{hint}</span>}
        </button>
      )}

      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
