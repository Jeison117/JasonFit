import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, Trash2 } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { WeeklyPlan, WorkoutLog } from '../../types/database';
import { MONTH_NAMES_ES, WEEK_DAYS, formatShortDateEs } from './constants';

export interface ComplianceCalendarProps {
  workoutLogs: WorkoutLog[];
  weeklyPlan: WeeklyPlan[];
  onDeleteLog: (id: string) => Promise<void>;
}

export function ComplianceCalendar({
  workoutLogs,
  weeklyPlan,
  onDeleteLog,
}: ComplianceCalendarProps) {
  const today = new Date();
  const todayStr = toLocalDateString(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0..11
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loggedDates = useMemo(
    () => new Set(workoutLogs.map((l) => l.log_date)),
    [workoutLogs]
  );

  const trackingStartDate = useMemo(() => {
    if (workoutLogs.length === 0) return null;
    let earliest = workoutLogs[0].log_date;
    for (const log of workoutLogs) {
      if (log.log_date < earliest) earliest = log.log_date;
    }
    return earliest;
  }, [workoutLogs]);

  const planByDow = useMemo(() => {
    const map = new Map<number, WeeklyPlan>();
    weeklyPlan.forEach((p) => map.set(p.day_of_week, p));
    return map;
  }, [weeklyPlan]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const firstStr = toLocalDateString(firstOfMonth);
    const leadingEmpty = getDayOfWeekIndex(firstStr); // 0 = Lunes .. 6 = Domingo
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: ({ day: number; dateStr: string; dow: number } | null)[] = [];
    for (let i = 0; i < leadingEmpty; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(viewMonth + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${viewYear}-${m}-${d}`;
      cells.push({
        day,
        dateStr,
        dow: getDayOfWeekIndex(dateStr),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDeleteLog = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteLog(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Monthly adherence calendar */}
      <section
        aria-label="Calendario mensual de cumplimiento"
        className="rounded-card bg-surface border border-hairline p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-ink">
            {MONTH_NAMES_ES[viewMonth]} {viewYear}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Mes anterior"
              onClick={goPrevMonth}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Mes siguiente"
              onClick={goNextMonth}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEK_DAYS.map((d) => (
            <span key={d.dayOfWeek} className="text-[11px] font-medium text-stone py-1">
              {d.short}
            </span>
          ))}
        </div>

        {/* Days grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-10" />;
            }

            const isCompleted = loggedDates.has(cell.dateStr);
            const plan = planByDow.get(cell.dow);
            const isRest = plan?.is_rest_day ?? false;
            const isPlannedWorkout = !isRest && Boolean(plan?.routine_id);
            const isToday = cell.dateStr === todayStr;
            const isPastMissed =
              !isCompleted &&
              !isRest &&
              trackingStartDate !== null &&
              cell.dateStr >= trackingStartDate &&
              cell.dateStr < todayStr;

            const statusLabel = isCompleted
              ? 'Entrenado'
              : isRest
                ? 'Descanso'
                : isPastMissed
                  ? 'Falta'
                  : 'Pendiente';

            return (
              <div
                key={cell.dateStr}
                className={[
                  'h-10 rounded-lg flex flex-col items-center justify-center relative font-mono tabular-nums text-xs transition-colors',
                  isCompleted
                    ? 'bg-[#39D353] text-[#052E16] font-semibold'
                    : isRest
                      ? 'bg-[#050506] border border-dotted border-[#4A4A52] text-stone'
                      : isPastMissed
                        ? 'bg-[#EF4444]/15 border border-dashed border-[#EF4444]/70 text-[#FCA5A5]'
                        : 'bg-surface text-ink',
                  isToday && !isCompleted ? 'ring-1 ring-ink font-semibold' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <span>{cell.day}</span>
                <span className="sr-only"> — {statusLabel}</span>
                {isCompleted ? (
                  <span
                    className="w-2.5 h-[2px] rounded-full bg-[#052E16]/75 mt-0.5"
                    aria-hidden="true"
                  />
                ) : isPastMissed ? (
                  <span
                    className="w-2 h-[1.5px] rounded-full bg-[#FCA5A5] mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  isPlannedWorkout && (
                    <span
                      className="w-1 h-1 rounded-full bg-terracotta mt-0.5"
                      aria-hidden="true"
                    />
                  )
                )}
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="pt-2 border-t border-hairline flex flex-wrap items-center gap-4 text-xs text-stone">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#39D353] inline-flex items-end justify-center pb-[2px]"
              aria-hidden="true"
            >
              <span className="w-1.5 h-[1.5px] rounded-full bg-[#052E16]/80" />
            </span>
            Entrenado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#EF4444]/20 border border-dashed border-[#EF4444]/80"
              aria-hidden="true"
            />
            Falta
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm bg-[#050506] border border-dotted border-[#4A4A52]"
              aria-hidden="true"
            />
            Descanso
          </span>
        </div>
      </section>

      {/* Recent completed sessions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-ink">Sesiones recientes</h3>
          <span className="text-xs text-stone font-mono tabular-nums">
            {workoutLogs.length} registradas
          </span>
        </div>

        {workoutLogs.length === 0 ? (
          <EmptyState
            icon={<Calendar className="w-6 h-6" strokeWidth={1.75} />}
            title="Sin sesiones registradas"
            description="Cuando completes un entrenamiento aparecerá aquí y en tu calendario."
          />
        ) : (
          <div className="rounded-card bg-surface border border-hairline divide-y divide-hairline overflow-hidden">
            {workoutLogs.slice(0, 20).map((log) => {
              const isConfirming = confirmDeleteId === log.id;

              return (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums text-xs text-stone">
                          {formatShortDateEs(log.log_date)}
                        </span>
                        <span className="text-stone">·</span>
                        <p className="text-sm font-semibold text-ink truncate">
                          {log.routine_name}
                        </p>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-stone font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                          {log.duration_minutes} min
                        </span>
                      </div>
                      {log.notes && (
                        <p className="mt-1 text-xs text-stone">{log.notes}</p>
                      )}
                    </div>

                    {!isConfirming && (
                      <button
                        type="button"
                        aria-label={`Eliminar sesión ${log.routine_name}`}
                        onClick={() => setConfirmDeleteId(log.id)}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>

                  {isConfirming && (
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <span className="text-xs text-stone mr-auto">¿Eliminar registro?</span>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deletingId === log.id}
                      >
                        Cancelar
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        loading={deletingId === log.id}
                        onClick={() => handleDeleteLog(log.id)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
