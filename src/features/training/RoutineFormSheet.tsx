import { useEffect, useState } from 'react';
import { Button, Input, Sheet } from '../../components/ui';
import type { RoutineInput } from '../../hooks/useTraining';
import type { Routine } from '../../types/database';

export interface RoutineFormSheetProps {
  open: boolean;
  onClose: () => void;
  initialRoutine: Routine | null;
  onSave: (input: RoutineInput, editingId?: string) => Promise<void>;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function RoutineFormSheet({
  open,
  onClose,
  initialRoutine,
  onSave,
}: RoutineFormSheetProps) {
  const [name, setName] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [videoUrl, setVideoUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialRoutine) {
      setName(initialRoutine.name);
      setEstimatedMinutes(String(initialRoutine.estimated_minutes || 30));
      setVideoUrl(initialRoutine.video_url || '');
    } else {
      setName('');
      setEstimatedMinutes('30');
      setVideoUrl('');
    }
    setError(null);
  }, [open, initialRoutine]);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('El nombre del ejercicio es obligatorio.');
      return;
    }

    const minutes = Number(estimatedMinutes);
    if (!Number.isFinite(minutes) || minutes < 1) {
      setError('Indica un tiempo de realización válido en minutos.');
      return;
    }

    const trimmedUrl = videoUrl.trim();
    if (!trimmedUrl) {
      setError('El enlace del video de YouTube es obligatorio.');
      return;
    }
    if (!isValidHttpUrl(trimmedUrl)) {
      setError('Ingresa un enlace válido (ej. https://www.youtube.com/...).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: trimmedName,
          estimated_minutes: Math.round(minutes),
          video_url: trimmedUrl,
          category: null,
          description: null,
          exercises: [],
        },
        initialRoutine?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la rutina.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initialRoutine ? 'Editar rutina' : 'Nueva rutina'}
      description="Ingresa el ejercicio, tiempo estimado y enlace del video de YouTube."
      footer={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            variant="accent"
            size="md"
            fullWidth
            loading={saving}
            onClick={handleSubmit}
          >
            {initialRoutine ? 'Guardar cambios' : 'Crear rutina'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Input
          label="Nombre del ejercicio"
          placeholder="Ej. Full Body en casa"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          label="Tiempo de realización"
          type="number"
          inputMode="numeric"
          min={1}
          unit="min"
          numeric
          value={estimatedMinutes}
          onChange={(e) => setEstimatedMinutes(e.target.value)}
        />

        <Input
          label="Enlace del video de YouTube"
          type="url"
          inputMode="url"
          placeholder="https://www.youtube.com/watch?v=..."
          value={videoUrl}
          onChange={(e) => setVideoUrl(e.target.value)}
        />

        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
