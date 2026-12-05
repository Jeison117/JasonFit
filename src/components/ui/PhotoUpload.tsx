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
  className = '',
}: PhotoUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  useEffect(() => {
    if (error && localPreview) {
      URL.revokeObjectURL(localPreview);
      setLocalPreview(null);
    }
  }, [error, localPreview]);

  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
      }
    };
  }, [localPreview]);

  const previewUrl = value ?? localPreview;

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
    <div className={['w-full space-y-1.5', className].filter(Boolean).join(' ')}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink">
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

      {previewUrl ? (
        <div className="relative overflow-hidden rounded-card border border-hairline bg-subtle">
          <img
            src={previewUrl}
            alt={label}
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
