import { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Button, Input, Sheet } from '../../components/ui';
import { toLocalDateString, type LogWorkoutInput } from '../../hooks/useTraining';
import type { CompletedExerciseItem, Routine } from '../../types/database';

export interface WorkoutLoggerSheetProps {
  open: boolean;
  onClose: () => void;
  routines: Routine[];
  initialRoutine: Routine | null;
  onSave: (input: LogWorkoutInput) => Promise<void>;
}

function mapRoutineExercises(routine: Routine | null): CompletedExerciseItem[] {
  if (!routine) return [];
  return routine.exercises.map((ex) => ({
    name: ex.name,
    sets: ex.sets,
    reps: ex.reps,
    weight: ex.weight ?? null,
    completed: true,
  }));
}

export function WorkoutLoggerSheet({
  open,
  onClose,
  routines,
  initialRoutine,
  onSave,
}: WorkoutLoggerSheetProps) {
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>('custom');
  const [routineName, setRoutineName] = useState('Entrenamiento libre');
  const [logDate, setLogDate] = useState(toLocalDateString());
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [exercises, setExercises] = useState<CompletedExerciseItem[]>([]);
  const [quickExerciseName, setQuickExerciseName] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLogDate(toLocalDateString());
    setNotes('');
    setQuickExerciseName('');
    setError(null);

    if (initialRoutine) {
      setSelectedRoutineId(initialRoutine.id);
      setRoutineName(initialRoutine.name);
      setDurationMinutes(String(initialRoutine.estimated_minutes || 45));
      setExercises(mapRoutineExercises(initialRoutine));
    } else {
      setSelectedRoutineId('custom');
      setRoutineName('Entrenamiento libre');
      setDurationMinutes('40');
      setExercises([]);
    }
  }, [open, initialRoutine]);

  const handleSelectRoutine = (value: string) => {
    setSelectedRoutineId(value);
    if (value === 'custom') {
      setRoutineName('Entrenamiento libre');
      setDurationMinutes('40');
      setExercises([]);
      return;
    }
    const found = routines.find((r) => r.id === value) ?? null;
    if (found) {
      setRoutineName(found.name);
      setDurationMinutes(String(found.estimated_minutes || 45));
      setExercises(mapRoutineExercises(found));
    }
  };

  const toggleExercise = (index: number) => {
    setExercises((prev) =>
      prev.map((ex, idx) =>
        idx === index ? { ...ex, completed: !ex.completed } : ex
      )
    );
  };

  const addQuickExercise = () => {
    const trimmed = quickExerciseName.trim();
    if (!trimmed) return;
    setExercises((prev) => [
      ...prev,
      { name: trimmed, sets: 3, reps: '10', weight: null, completed: true },
    ]);
    setQuickExerciseName('');
  };

  const handleSubmit = async () => {
    if (!routineName.trim()) {
      setError('Indica un nombre para la sesión.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        log_date: logDate,
        routine_id: selectedRoutineId === 'custom' ? null : selectedRoutineId,
        routine_name: routineName.trim(),
        duration_minutes: Math.max(1, Number(durationMinutes) || 30),
        exercises_completed: exercises,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el entreno.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Registrar entrenamiento"
      description="Marca los ejercicios completados y guarda la sesión."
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
            Guardar sesión
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Routine selector */}
        <div className="space-y-1.5">
          <label htmlFor="logger-routine" className="block text-sm font-medium text-ink">
            Rutina o sesión
          </label>
          <select
            id="logger-routine"
            value={selectedRoutineId}
            onChange={(e) => handleSelectRoutine(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-surface border border-hairline text-sm text-ink focus:outline-none focus:border-ink"
          >
            <option value="custom">Sesión libre</option>
            {routines.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.estimated_minutes} min)
              </option>
            ))}
          </select>
        </div>

        {selectedRoutineId === 'custom' && (
          <Input
            label="Nombre de la sesión"
            value={routineName}
            onChange={(e) => setRoutineName(e.target.value)}
            placeholder="Ej. Carrera 5K o Circuito"
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Fecha"
            type="date"
            numeric
            value={logDate}
            onChange={(e) => setLogDate(e.target.value)}
          />
          <Input
            label="Duración"
            type="number"
            inputMode="numeric"
            min={1}
            unit="min"
            numeric
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
          />
        </div>

        {/* Exercise checkoff */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Ejercicios</p>
            {exercises.length > 0 && (
              <span className="text-xs text-stone font-mono tabular-nums">
                {exercises.filter((e) => e.completed).length}/{exercises.length}
              </span>
            )}
          </div>

          {exercises.length > 0 && (
            <div className="rounded-xl border border-hairline divide-y divide-hairline overflow-hidden">
              {exercises.map((ex, idx) => (
                <button
                  key={`${ex.name}-${idx}`}
                  type="button"
                  onClick={() => toggleExercise(idx)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-subtle/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p
                      className={[
                        'text-sm font-medium truncate',
                        ex.completed ? 'text-ink' : 'text-stone line-through',
                      ].join(' ')}
                    >
                      {ex.name}
                    </p>
                    <p className="text-xs text-stone font-mono tabular-nums">
                      {ex.sets} × {ex.reps}
                      {ex.weight ? ` · ${ex.weight} kg` : ''}
                    </p>
                  </div>

                  <span
                    className={[
                      'w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                      ex.completed
                        ? 'bg-terracotta border-terracotta text-white'
                        : 'bg-surface border-hairline text-transparent',
                    ].join(' ')}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Quick add exercise */}
          <div className="flex items-center gap-2 pt-1">
            <div className="flex-1">
              <Input
                placeholder="Añadir ejercicio rápido..."
                value={quickExerciseName}
                onChange={(e) => setQuickExerciseName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addQuickExercise();
                  }
                }}
              />
            </div>
            <Button
              variant="secondary"
              size="md"
              leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
              onClick={addQuickExercise}
            >
              Añadir
            </Button>
          </div>
        </div>

        <Input
          label="Notas (opcional)"
          placeholder="Sensaciones, PRs o ajustes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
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
