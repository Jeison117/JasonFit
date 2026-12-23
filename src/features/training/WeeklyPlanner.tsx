import { useState } from 'react';
import { ChevronRight, Moon, Dumbbell, Check } from 'lucide-react';
import { Button, Input, Sheet } from '../../components/ui';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { Routine, WeeklyPlan } from '../../types/database';
import { WEEK_DAYS } from './constants';

export interface WeeklyPlannerProps {
  weeklyPlan: WeeklyPlan[];
  routines: Routine[];
  onSaveDay: (
    dayOfWeek: number,
    patch: { routine_id: string | null; is_rest_day: boolean; notes?: string | null }
  ) => Promise<WeeklyPlan>;
}

export function WeeklyPlanner({ weeklyPlan, routines, onSaveDay }: WeeklyPlannerProps) {
  const todayDow = getDayOfWeekIndex(toLocalDateString());
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);
  const [isRestDay, setIsRestDay] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const openEditor = (dayOfWeek: number) => {
    const existing = weeklyPlan.find((d) => d.day_of_week === dayOfWeek);
    setEditingDay(dayOfWeek);
    setIsRestDay(existing?.is_rest_day ?? false);
    setSelectedRoutineId(existing?.routine_id ?? null);
    setNotes(existing?.notes ?? '');
    setSaveError(null);
  };

  const handleSave = async () => {
    if (editingDay === null) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSaveDay(editingDay, {
        routine_id: isRestDay ? null : selectedRoutineId,
        is_rest_day: isRestDay,
        notes: notes.trim() || null,
      });
      setEditingDay(null);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'No se pudo guardar la planificación.'
      );
    } finally {
      setSaving(false);
    }
  };

  const editingLabel =
    editingDay !== null ? WEEK_DAYS[editingDay]?.label ?? '' : '';

  return (
    <div className="space-y-3">
      <div className="rounded-card bg-surface border border-hairline divide-y divide-hairline overflow-hidden">
        {WEEK_DAYS.map(({ dayOfWeek, label }) => {
          const plan = weeklyPlan.find((d) => d.day_of_week === dayOfWeek);
          const routine =
            plan && !plan.is_rest_day && plan.routine_id
              ? routines.find((r) => r.id === plan.routine_id)
              : null;
          const isToday = dayOfWeek === todayDow;

          return (
            <button
              key={dayOfWeek}
              type="button"
              onClick={() => openEditor(dayOfWeek)}
              className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-subtle/60 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{label}</span>
                  {isToday && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-terracotta/10 text-terracotta">
                      Hoy
                    </span>
                  )}
                </div>

                {plan?.is_rest_day ? (
                  <p className="mt-0.5 text-xs text-stone inline-flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Día de descanso
                  </p>
                ) : routine ? (
                  <p className="mt-0.5 text-xs text-ink/80 inline-flex items-center gap-1.5 truncate">
                    <Dumbbell className="w-3.5 h-3.5 text-terracotta shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{routine.name}</span>
                    <span className="font-mono tabular-nums text-stone shrink-0">
                      · {routine.estimated_minutes} min
                    </span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-stone">Sin rutina asignada</p>
                )}
              </div>

              <ChevronRight className="w-4 h-4 text-stone shrink-0" strokeWidth={1.75} />
            </button>
          );
        })}
      </div>

      <Sheet
        open={editingDay !== null}
        onClose={() => setEditingDay(null)}
        title={`Planificar ${editingLabel}`}
        description="Asigna una rutina o márcalo como día de descanso."
        footer={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setEditingDay(null)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              variant="accent"
              size="md"
              fullWidth
              loading={saving}
              onClick={handleSave}
            >
              Guardar día
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          {/* Rest day toggle */}
          <button
            type="button"
            aria-pressed={isRestDay}
            onClick={() => setIsRestDay((prev) => !prev)}
            className={[
              'w-full min-h-[48px] px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors',
              isRestDay
                ? 'bg-ink text-[#0B0B0C] border-ink'
                : 'bg-surface text-ink border-hairline hover:bg-subtle/60',
            ].join(' ')}
          >
            <div className="flex items-center gap-3">
              <Moon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <div>
                <p className="text-sm font-medium">Día de descanso</p>
                <p className={isRestDay ? 'text-xs text-[#0B0B0C]/75' : 'text-xs text-stone'}>
                  No rompe tu racha si no entrenas este día
                </p>
              </div>
            </div>
            {isRestDay && <Check className="w-4 h-4 shrink-0" strokeWidth={2} />}
          </button>

          {/* Routine selection */}
          {!isRestDay && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">Rutina asignada</p>
              {routines.length === 0 ? (
                <p className="text-xs text-stone py-3 px-3 rounded-xl bg-subtle">
                  Aún no has creado rutinas. Crea una en la pestaña Rutinas para asignarla aquí.
                </p>
              ) : (
                <div className="rounded-xl border border-hairline divide-y divide-hairline overflow-hidden">
                  <button
                    type="button"
                    aria-pressed={selectedRoutineId === null}
                    onClick={() => setSelectedRoutineId(null)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between text-left hover:bg-subtle/50"
                  >
                    <span className="text-sm text-stone">Sin rutina asignada</span>
                    {selectedRoutineId === null && (
                      <Check className="w-4 h-4 text-terracotta" strokeWidth={2} />
                    )}
                  </button>
                  {routines.map((routine) => {
                    const selected = selectedRoutineId === routine.id;
                    return (
                      <button
                        key={routine.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedRoutineId(routine.id)}
                        className="w-full min-h-[48px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-subtle/50"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">
                            {routine.name}
                          </p>
                          <p className="text-xs text-stone font-mono tabular-nums">
                            {routine.estimated_minutes} min
                          </p>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-terracotta shrink-0" strokeWidth={2} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <Input
            label="Notas del día (opcional)"
            placeholder="Ej. Priorizar técnica o movilidad"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          {saveError && (
            <p className="text-xs text-danger" role="alert">
              {saveError}
            </p>
          )}
        </div>
      </Sheet>
    </div>
  );
}
