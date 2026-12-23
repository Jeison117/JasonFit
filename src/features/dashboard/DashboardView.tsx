import {
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  ExternalLink,
  Flame,
  Moon,
  Play,
  Plus,
} from 'lucide-react';
import type { AppTab } from '../../components/layout/AppShell';
import { Button, ProgressBar } from '../../components/ui';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import { getSafeHttpUrl } from '../../lib/url';
import type {
  FoodLog,
  Routine,
  UserSettings,
  WeeklyPlan,
  WorkoutLog,
} from '../../types/database';
import { StreakContributionGrid } from './StreakContributionGrid';

export interface DashboardStreakSummary {
  currentStreak: number;
  bestStreak: number;
}

export interface DashboardViewProps {
  settings: UserSettings | null;
  routines: Routine[];
  weeklyPlan: WeeklyPlan[];
  workoutLogs: WorkoutLog[];
  todayFoodLogs: FoodLog[];
  streak: DashboardStreakSummary;
  loading?: boolean;
  onNavigate: (tab: AppTab) => void;
  onQuickAddFood: () => void;
  onStartWorkoutLog: (routine: Routine | null) => void;
  onStartGuidedWorkout: (routine: Routine) => void;
}

export function DashboardView({
  settings,
  routines,
  weeklyPlan,
  workoutLogs,
  todayFoodLogs,
  streak,
  loading = false,
  onNavigate,
  onQuickAddFood,
  onStartWorkoutLog,
  onStartGuidedWorkout,
}: DashboardViewProps) {
  const todayIso = toLocalDateString();
  const todayDow = getDayOfWeekIndex(todayIso);

  const todayPlan = weeklyPlan.find((p) => p.day_of_week === todayDow);
  const todayRoutine = todayPlan?.routine_id
    ? routines.find((r) => r.id === todayPlan.routine_id) ?? null
    : null;
  const safeTodayRoutineVideoUrl = getSafeHttpUrl(todayRoutine?.video_url);
  const todayWorkoutLog = workoutLogs.find((log) => log.log_date === todayIso);

  const calGoal = settings?.daily_calories_goal ?? 2200;
  const protGoal = settings?.daily_protein_goal ?? 150;
  const carbsGoal = settings?.daily_carbs_goal ?? 220;
  const fatGoal = settings?.daily_fat_goal ?? 70;

  const totals = todayFoodLogs.reduce(
    (acc, item) => ({
      calories: acc.calories + Number(item.calories || 0),
      protein: acc.protein + Number(item.protein || 0),
      carbs: acc.carbs + Number(item.carbs || 0),
      fat: acc.fat + Number(item.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const diffCalories = Math.round(calGoal - totals.calories);
  const isOverCalories = diffCalories < 0;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Resumen de hoy</h1>
      {/* Streak & compact GitHub-style current month grid */}
      <section className="rounded-card border border-hairline bg-surface px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <p className="text-xs font-medium text-stone">Racha actual</p>

            <div className="flex items-center gap-2.5">
              <Flame
                className={[
                  'h-9 w-9 shrink-0',
                  streak.currentStreak > 0
                    ? 'text-terracotta fill-terracotta/20'
                    : 'text-stone/60',
                ].join(' ')}
                strokeWidth={1.75}
              />
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono tabular-nums text-4xl font-bold tracking-tight text-ink leading-none">
                  {streak.currentStreak}
                </span>
                <span className="text-sm font-medium text-stone">
                  {streak.currentStreak === 1 ? 'día' : 'días'}
                </span>
              </div>
            </div>
          </div>

          <StreakContributionGrid
            workoutLogs={workoutLogs}
            weeklyPlan={weeklyPlan}
          />
        </div>
      </section>

      {/* Today's workout */}
      <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">Entreno de hoy</h2>
          <button
            type="button"
            onClick={() => onNavigate('entreno')}
            className="min-h-[44px] -my-2 px-2 inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink transition-colors"
          >
            <span>Ver plan</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4">
          {loading ? (
            <div className="h-14 rounded-xl bg-subtle animate-pulse" />
          ) : todayWorkoutLog ? (
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="h-5 w-5 text-success shrink-0 mt-0.5"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {todayWorkoutLog.routine_name}
                  </p>
                  <p className="text-xs text-stone mt-0.5">
                    Completado ·{' '}
                    <span className="font-mono tabular-nums">
                      {todayWorkoutLog.duration_minutes} min
                    </span>
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('entreno')}
              >
                Detalle
              </Button>
            </div>
          ) : todayPlan?.is_rest_day ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Moon className="h-5 w-5 text-stone shrink-0" strokeWidth={1.75} />
                <div>
                  <p className="text-sm font-medium text-ink">Día de descanso</p>
                  <p className="text-xs text-stone">
                    Recuperación programada en tu plan semanal.
                  </p>
                </div>
              </div>
            </div>
          ) : todayRoutine ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink truncate">
                    {todayRoutine.name}
                  </p>
                  <p className="text-xs text-stone mt-0.5 font-mono tabular-nums">
                    {todayRoutine.estimated_minutes} min
                    {todayRoutine.exercises.length > 0
                      ? ` · ${todayRoutine.exercises.length} ${
                          todayRoutine.exercises.length === 1
                            ? 'ejercicio'
                            : 'ejercicios'
                        }`
                      : ''}
                  </p>
                </div>
                <Dumbbell
                  className="h-5 w-5 text-terracotta shrink-0"
                  strokeWidth={1.75}
                />
              </div>

              {todayRoutine.exercises.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="accent"
                    fullWidth
                    leftIcon={<Play className="h-4 w-4" strokeWidth={1.75} />}
                    onClick={() => onStartGuidedWorkout(todayRoutine)}
                  >
                    Iniciar
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => onStartWorkoutLog(todayRoutine)}
                  >
                    Registrar
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {safeTodayRoutineVideoUrl ? (
                    <a
                      href={safeTodayRoutineVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[44px] px-4 rounded-xl bg-terracotta text-[#0B0B0C] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all"
                    >
                      <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span>Ir al entrenamiento</span>
                    </a>
                  ) : null}
                  <Button
                    variant={safeTodayRoutineVideoUrl ? 'secondary' : 'accent'}
                    fullWidth={!safeTodayRoutineVideoUrl}
                    onClick={() => onStartWorkoutLog(todayRoutine)}
                  >
                    {safeTodayRoutineVideoUrl ? 'Registrar' : 'Iniciar entreno'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink">
                  Sin rutina asignada
                </p>
                <p className="text-xs text-stone">
                  Asigna una rutina para hoy o registra una sesión libre.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onNavigate('entreno')}
              >
                Planificar
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Today's nutrition */}
      <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
        <div className="flex items-center justify-between px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">Nutrición de hoy</h2>
          <div className="flex items-center gap-1 -my-2">
            <button
              type="button"
              onClick={() => onNavigate('nutricion')}
              className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink transition-colors"
            >
              <span>Ver diario</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Registrar comida"
              onClick={onQuickAddFood}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-terracotta text-[#0B0B0C] hover:opacity-90 active:scale-[0.96] transition-all"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="font-mono tabular-nums text-2xl font-semibold text-ink">
                {Math.round(totals.calories)}
              </span>
              <span className="ml-1.5 text-xs font-mono tabular-nums text-stone">
                / {calGoal} kcal
              </span>
            </div>
            <span className="text-xs text-stone">
              {isOverCalories ? 'Excedido:' : 'Restantes:'}{' '}
              <span
                className={[
                  'font-mono tabular-nums font-medium',
                  isOverCalories ? 'text-danger' : 'text-ink',
                ].join(' ')}
              >
                {Math.abs(diffCalories)} kcal
              </span>
            </span>
          </div>

          <ProgressBar
            value={totals.calories}
            max={calGoal}
            tone={isOverCalories ? 'danger' : 'terracotta'}
            ariaLabel="Calorías diarias"
          />

          <div className="grid grid-cols-3 gap-3 pt-1">
            {[
              {
                label: 'Proteína',
                value: totals.protein,
                max: protGoal,
                tone: 'protein' as const,
              },
              {
                label: 'Carbs',
                value: totals.carbs,
                max: carbsGoal,
                tone: 'carbs' as const,
              },
              {
                label: 'Grasas',
                value: totals.fat,
                max: fatGoal,
                tone: 'fat' as const,
              },
            ].map((macro) => (
              <div key={macro.label} className="min-w-0 space-y-1.5">
                <div className="space-y-0.5">
                  <p className="truncate text-xs font-medium text-ink">
                    {macro.label}
                  </p>
                  <p className="truncate font-mono tabular-nums text-xs text-stone">
                    {Math.round(macro.value)}/{macro.max}g
                  </p>
                </div>
                <ProgressBar
                  value={macro.value}
                  max={macro.max}
                  tone={macro.tone}
                  size="sm"
                  ariaLabel={macro.label}
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
