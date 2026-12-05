import { useEffect, useState } from 'react';
import { Button, Input, Sheet } from '../../components/ui';
import { toLocalDateString, type LogWorkoutInput } from '../../hooks/useTraining';
import type { Routine } from '../../types/database';

export interface WorkoutLoggerSheetProps {
  open: boolean;
  onClose: () => void;
  routines: Routine[];
  initialRoutine: Routine | null;
  onSave: (input: LogWorkoutInput) => Promise<void>;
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
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLogDate(toLocalDateString());
    setNotes('');
    setError(null);

    if (initialRoutine) {
      setSelectedRoutineId(initialRoutine.id);
      setRoutineName(initialRoutine.name);
      setDurationMinutes(String(initialRoutine.estimated_minutes || 45));
    } else {
      setSelectedRoutineId('custom');
      setRoutineName('Entrenamiento libre');
      setDurationMinutes('40');
    }
  }, [open, initialRoutine]);

  const handleSelectRoutine = (value: string) => {
    setSelectedRoutineId(value);
    if (value === 'custom') {
      setRoutineName('Entrenamiento libre');
      setDurationMinutes('40');
      return;
    }
    const found = routines.find((r) => r.id === value) ?? null;
    if (found) {
      setRoutineName(found.name);
      setDurationMinutes(String(found.estimated_minutes || 45));
    }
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
      description="Guarda la duración y fecha de tu sesión."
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
        <div className="space-y-1.5">
          <label htmlFor="logger-routine" className="block text-sm font-medium text-ink">
            Rutina o sesión
          </label>
          <select
            id="logger-routine"
            value={selectedRoutineId}
            onChange={(e) => handleSelectRoutine(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-surface border border-hairline text-base text-ink focus:outline-none focus:border-ink"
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

        <Input
          label="Notas (opcional)"
          placeholder="Sensaciones o comentarios"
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
