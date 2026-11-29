import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, Sheet } from '../../components/ui';
import type { RoutineInput } from '../../hooks/useTraining';
import type { ExerciseItem, Routine } from '../../types/database';
import { ROUTINE_CATEGORIES } from './constants';

export interface RoutineFormSheetProps {
  open: boolean;
  onClose: () => void;
  initialRoutine: Routine | null;
  onSave: (input: RoutineInput, editingId?: string) => Promise<void>;
}

function createEmptyExercise(): ExerciseItem {
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    name: '',
    sets: 3,
    reps: '10',
    weight: null,
    rest_seconds: 60,
  };
}

export function RoutineFormSheet({
  open,
  onClose,
  initialRoutine,
  onSave,
}: RoutineFormSheetProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Fuerza');
  const [estimatedMinutes, setEstimatedMinutes] = useState('45');
  const [description, setDescription] = useState('');
  const [exercises, setExercises] = useState<ExerciseItem[]>([createEmptyExercise()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialRoutine) {
      setName(initialRoutine.name);
      setCategory(initialRoutine.category || 'Fuerza');
      setEstimatedMinutes(String(initialRoutine.estimated_minutes || 45));
      setDescription(initialRoutine.description || '');
      setExercises(
        initialRoutine.exercises.length > 0
          ? initialRoutine.exercises.map((ex, idx) => ({
              ...ex,
              id: ex.id || `ex-${idx}-${Date.now()}`,
            }))
          : [createEmptyExercise()]
      );
    } else {
      setName('');
      setCategory('Fuerza');
      setEstimatedMinutes('45');
      setDescription('');
      setExercises([createEmptyExercise()]);
    }
    setError(null);
  }, [open, initialRoutine]);

  const updateExercise = (index: number, patch: Partial<ExerciseItem>) => {
    setExercises((prev) =>
      prev.map((ex, idx) => (idx === index ? { ...ex, ...patch } : ex))
    );
  };

  const removeExercise = (index: number) => {
    setExercises((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  };

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('El nombre de la rutina es obligatorio.');
      return;
    }

    const validExercises = exercises
      .map((ex) => ({
        ...ex,
        name: ex.name.trim(),
        sets: Math.max(1, Number(ex.sets) || 1),
        reps: ex.reps.trim() || '10',
        weight: ex.weight !== null && ex.weight !== undefined && !Number.isNaN(Number(ex.weight))
          ? Number(ex.weight)
          : null,
        rest_seconds:
          ex.rest_seconds !== null &&
          ex.rest_seconds !== undefined &&
          !Number.isNaN(Number(ex.rest_seconds))
            ? Number(ex.rest_seconds)
            : null,
      }))
      .filter((ex) => ex.name.length > 0);

    if (validExercises.length === 0) {
      setError('Agrega al menos un ejercicio con nombre.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          name: trimmedName,
          category,
          estimated_minutes: Math.max(1, Number(estimatedMinutes) || 45),
          description: description.trim() || null,
          exercises: validExercises,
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
      description="Define los ejercicios, series, repeticiones y descansos."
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
          placeholder="Ej. Torso Fuerza"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-ink">Categoría</p>
          <div className="flex flex-wrap gap-2">
            {ROUTINE_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={[
                    'min-h-[44px] px-3.5 rounded-xl text-sm font-medium border transition-colors',
                    active
                      ? 'bg-ink text-[#0B0B0C] border-ink'
                      : 'bg-surface text-stone border-hairline hover:text-ink',
                  ].join(' ')}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Duración estimada"
            type="number"
            inputMode="numeric"
            min={1}
            unit="min"
            numeric
            value={estimatedMinutes}
            onChange={(e) => setEstimatedMinutes(e.target.value)}
          />
          <Input
            label="Notas (opcional)"
            placeholder="Enfoque o ritmo"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Dynamic exercises list */}
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Ejercicios</p>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
              onClick={() => setExercises((prev) => [...prev, createEmptyExercise()])}
            >
              Añadir
            </Button>
          </div>

          <div className="rounded-xl border border-hairline divide-y divide-hairline overflow-hidden bg-surface">
            {exercises.map((ex, index) => (
              <div key={ex.id ?? index} className="p-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums text-xs text-stone w-5 shrink-0">
                    {index + 1}.
                  </span>
                  <div className="flex-1">
                    <Input
                      placeholder="Nombre del ejercicio (ej. Press banca)"
                      value={ex.name}
                      onChange={(e) => updateExercise(index, { name: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={`Quitar ejercicio ${index + 1}`}
                    disabled={exercises.length <= 1}
                    onClick={() => removeExercise(index)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger disabled:opacity-30 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Input
                    label="Series"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    numeric
                    value={String(ex.sets)}
                    onChange={(e) =>
                      updateExercise(index, { sets: Number(e.target.value) || 1 })
                    }
                  />
                  <Input
                    label="Reps"
                    placeholder="8-12"
                    numeric
                    value={ex.reps}
                    onChange={(e) => updateExercise(index, { reps: e.target.value })}
                  />
                  <Input
                    label="Peso"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.5"
                    unit="kg"
                    numeric
                    placeholder="-"
                    value={ex.weight ?? ''}
                    onChange={(e) =>
                      updateExercise(index, {
                        weight: e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                  <Input
                    label="Desc."
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={5}
                    unit="s"
                    numeric
                    placeholder="60"
                    value={ex.rest_seconds ?? ''}
                    onChange={(e) =>
                      updateExercise(index, {
                        rest_seconds:
                          e.target.value === '' ? null : Number(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
            ))}
          </div>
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
