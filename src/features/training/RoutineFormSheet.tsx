import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, Input, Sheet } from '../../components/ui';
import type { RoutineInput } from '../../hooks/useTraining';
import type { ExerciseItem, Routine } from '../../types/database';

export interface RoutineFormSheetProps {
  open: boolean;
  onClose: () => void;
  initialRoutine: Routine | null;
  onSave: (input: RoutineInput, editingId?: string) => Promise<void>;
}

interface DraftExercise {
  id: string;
  name: string;
  sets: string;
  restSeconds: string;
  reps: string;
  videoUrl: string;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function buildInitialDraft(initialRoutine: Routine | null): {
  name: string;
  estimatedMinutes: string;
  exercises: DraftExercise[];
} {
  if (initialRoutine) {
    return {
      name: initialRoutine.name,
      estimatedMinutes: String(initialRoutine.estimated_minutes || 30),
      exercises: (initialRoutine.exercises ?? []).map((item) => ({
        id: item.id || crypto.randomUUID(),
        name: item.name || '',
        sets: String(item.sets || 1),
        restSeconds: String(item.rest_seconds ?? 15),
        reps: item.reps || '',
        videoUrl: item.video_url || '',
      })),
    };
  }
  return { name: '', estimatedMinutes: '30', exercises: [] };
}

export function RoutineFormSheet({
  open,
  onClose,
  initialRoutine,
  onSave,
}: RoutineFormSheetProps) {
  const [name, setName] = useState(() =>
    open && initialRoutine ? initialRoutine.name : ''
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState(() =>
    open && initialRoutine ? String(initialRoutine.estimated_minutes || 30) : '30'
  );
  const [exercises, setExercises] = useState<DraftExercise[]>(() =>
    open ? buildInitialDraft(initialRoutine).exercises : []
  );
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevRoutine, setPrevRoutine] = useState<Routine | null>(initialRoutine);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (open !== prevOpen || initialRoutine !== prevRoutine) {
    setPrevOpen(open);
    setPrevRoutine(initialRoutine);
    if (open) {
      const draft = buildInitialDraft(initialRoutine);
      setName(draft.name);
      setEstimatedMinutes(draft.estimatedMinutes);
      setExercises(draft.exercises);
      setError(null);
    }
  }

  const handleAddExercise = () => {
    setExercises((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: '',
        sets: '1',
        restSeconds: '15',
        reps: '',
        videoUrl: '',
      },
    ]);
  };

  const handleUpdateExercise = (
    id: string,
    patch: Partial<Omit<DraftExercise, 'id'>>
  ) => {
    setExercises((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    setExercises((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
  };

  const handleRemoveExercise = (id: string) => {
    setExercises((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('El nombre de la rutina es obligatorio.');
      return;
    }

    const minutes = Number(estimatedMinutes);
    if (!Number.isFinite(minutes) || minutes < 1) {
      setError('Indica un tiempo estimado válido en minutos.');
      return;
    }

    const mappedExercises: ExerciseItem[] = [];
    for (let i = 0; i < exercises.length; i += 1) {
      const draft = exercises[i];
      const indexLabel = i + 1;
      const exName = draft.name.trim();
      if (!exName) {
        setError(`El nombre del ejercicio #${indexLabel} es obligatorio.`);
        return;
      }

      const setsNum = Number(draft.sets);
      if (!Number.isInteger(setsNum) || setsNum < 1) {
        setError(
          `Las series del ejercicio #${indexLabel} deben ser un entero mayor o igual a 1.`
        );
        return;
      }

      const restNum = Number(draft.restSeconds);
      if (!Number.isInteger(restNum) || restNum < 0) {
        setError(
          `El descanso del ejercicio #${indexLabel} debe ser un entero mayor o igual a 0 segundos.`
        );
        return;
      }

      const exVideoUrl = draft.videoUrl.trim();
      if (exVideoUrl && !isValidHttpUrl(exVideoUrl)) {
        setError(
          `El video del ejercicio #${indexLabel} debe ser un enlace válido (http/https).`
        );
        return;
      }

      mappedExercises.push({
        id: draft.id,
        name: exName,
        sets: setsNum,
        reps: draft.reps.trim(),
        rest_seconds: restNum,
        video_url: exVideoUrl || null,
      });
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: trimmedName,
          estimated_minutes: Math.round(minutes),
          video_url: initialRoutine?.video_url ?? null,
          exercises: mappedExercises,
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
      description="Configura el nombre, tiempo estimado y los ejercicios de la rutina."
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
          label="Nombre de la rutina"
          placeholder="Ej. Pecho y brazos"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          label="Tiempo estimado"
          type="number"
          inputMode="numeric"
          min={1}
          unit="min"
          numeric
          value={estimatedMinutes}
          onChange={(e) => setEstimatedMinutes(e.target.value)}
        />

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">
              Ejercicios de la rutina
            </h3>
            <span className="font-mono tabular-nums text-xs text-stone">
              {exercises.length}
            </span>
          </div>

          {exercises.length === 0 ? (
            <div className="rounded-xl border border-dashed border-hairline p-4 text-center text-xs text-stone">
              Agrega ejercicios con sus series y tiempos de descanso para usar el modo guiado.
            </div>
          ) : (
            <div className="space-y-3">
              {exercises.map((exercise, index) => (
                <div
                  key={exercise.id}
                  className="rounded-xl border border-hairline bg-canvas/50 p-3 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-xs font-medium text-stone">
                      Ejercicio {index + 1}
                    </span>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Subir ejercicio ${index + 1}`}
                        disabled={index === 0}
                        onClick={() => handleMoveExercise(index, -1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors disabled:opacity-35 disabled:pointer-events-none"
                      >
                        <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Bajar ejercicio ${index + 1}`}
                        disabled={index === exercises.length - 1}
                        onClick={() => handleMoveExercise(index, 1)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors disabled:opacity-35 disabled:pointer-events-none"
                      >
                        <ArrowDown className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar ejercicio ${index + 1}`}
                        onClick={() => handleRemoveExercise(exercise.id)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>

                  <Input
                    label="Nombre del ejercicio"
                    placeholder="Ej. Press de banca o Flexiones"
                    value={exercise.name}
                    onChange={(e) =>
                      handleUpdateExercise(exercise.id, { name: e.target.value })
                    }
                  />

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Series"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      numeric
                      value={exercise.sets}
                      onChange={(e) =>
                        handleUpdateExercise(exercise.id, { sets: e.target.value })
                      }
                    />
                    <Input
                      label="Descanso"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      unit="seg"
                      numeric
                      value={exercise.restSeconds}
                      onChange={(e) =>
                        handleUpdateExercise(exercise.id, {
                          restSeconds: e.target.value,
                        })
                      }
                    />
                  </div>

                  <Input
                    label="Objetivo (opcional)"
                    placeholder="Ej. 12 reps o 45 seg"
                    value={exercise.reps}
                    onChange={(e) =>
                      handleUpdateExercise(exercise.id, { reps: e.target.value })
                    }
                  />

                  <Input
                    label="Video de YouTube (opcional)"
                    type="url"
                    inputMode="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={exercise.videoUrl}
                    onChange={(e) =>
                      handleUpdateExercise(exercise.id, {
                        videoUrl: e.target.value,
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}

          <Button
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
            onClick={handleAddExercise}
          >
            Añadir ejercicio
          </Button>
        </div>

        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
