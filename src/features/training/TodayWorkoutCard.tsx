import { CalendarCheck2, Clock, ExternalLink, Moon, Play } from 'lucide-react';
import { Button } from '../../components/ui';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { Routine, WeeklyPlan, WorkoutLog } from '../../types/database';
import { WEEK_DAYS } from './constants';

export interface TodayWorkoutCardProps {
  weeklyPlan: WeeklyPlan[];
  routines: Routine[];
  workoutLogs: WorkoutLog[];
  onStartLog: (routine: Routine | null) => void;
}

export function TodayWorkoutCard({
  weeklyPlan,
  routines,
  workoutLogs,
  onStartLog,
}: TodayWorkoutCardProps) {
  const todayStr = toLocalDateString();
  const todayDow = getDayOfWeekIndex(todayStr);
  const todayLabel = WEEK_DAYS[todayDow]?.label ?? 'Hoy';
  const todayPlan = weeklyPlan.find((d) => d.day_of_week === todayDow);
  const plannedRoutine =
    todayPlan && !todayPlan.is_rest_day && todayPlan.routine_id
      ? routines.find((r) => r.id === todayPlan.routine_id) ?? null
      : null;

  const todayLogs = workoutLogs.filter((l) => l.log_date === todayStr);
  const hasLoggedToday = todayLogs.length > 0;

  return (
    <section
      aria-label="Entrenamiento de hoy"
      className="rounded-card bg-surface border border-hairline p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-medium text-stone">
            <span>{todayLabel}</span>
            {hasLoggedToday && (
              <span className="inline-flex items-center gap-1 text-success font-semibold">
                <CalendarCheck2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                Completado
              </span>
            )}
          </div>

          {todayPlan?.is_rest_day ? (
            <div className="mt-1 flex items-center gap-2">
              <Moon className="w-4 h-4 text-stone shrink-0" strokeWidth={1.75} />
              <h2 className="text-base font-semibold text-ink truncate">
                Día de descanso
              </h2>
            </div>
          ) : plannedRoutine ? (
            <h2 className="mt-1 text-base font-semibold text-ink truncate">
              {plannedRoutine.name}
            </h2>
          ) : (
            <h2 className="mt-1 text-base font-semibold text-ink truncate">
              Sin rutina asignada hoy
            </h2>
          )}

          {plannedRoutine ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone">
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                {plannedRoutine.estimated_minutes} min
              </span>
              {plannedRoutine.video_url && (
                <a
                  href={plannedRoutine.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-terracotta hover:underline font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Abrir entrenamiento en YouTube
                </a>
              )}
            </div>
          ) : todayPlan?.is_rest_day ? (
            <p className="mt-1 text-xs text-stone">
              Tu racha se mantiene intacta. Si entrenas hoy, igual contará.
            </p>
          ) : (
            <p className="mt-1 text-xs text-stone">
              Asigna una rutina en el plan semanal o registra una sesión libre.
            </p>
          )}
        </div>
      </div>

      <Button
        variant={hasLoggedToday ? 'secondary' : 'accent'}
        size="md"
        fullWidth
        leftIcon={<Play className="w-4 h-4" strokeWidth={1.75} />}
        onClick={() => onStartLog(plannedRoutine)}
      >
        {hasLoggedToday
          ? 'Registrar otra sesión'
          : plannedRoutine
            ? 'Registrar entrenamiento de hoy'
            : 'Registrar sesión'}
      </Button>
    </section>
  );
}
