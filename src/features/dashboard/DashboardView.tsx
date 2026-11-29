import { ArrowRight, CheckCircle2, Dumbbell, Flame, Moon, Plus, Utensils } from 'lucide-react';
import type { AppTab } from '../../components/layout/AppShell';
import { Button, ProgressBar } from '../../components/ui';
import type {
  FoodLog,
  Routine,
  UserSettings,
  WeeklyPlan,
  WorkoutLog,
} from '../../types/database';

export interface DashboardStreakSummary {
  currentStreak: number;
  bestStreak: number;
  weeklyCompleted: number;
  weeklyPlanned: number;
}

export interface DashboardViewProps {
  settings: UserSettings | null;
  routines: Routine[];
  weeklyPlan: WeeklyPlan[];
  workoutLogs: WorkoutLog[];
  foodLogs: FoodLog[];
  streak: DashboardStreakSummary;
  loading?: boolean;
  onNavigate: (tab: AppTab) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayDayOfWeek(): number {
  // 0 = Lunes .. 6 = Domingo
  return (new Date().getDay() + 6) % 7;
}

export function DashboardView({
  settings,
  routines,
  weeklyPlan,
  workoutLogs,
  foodLogs,
  streak,
  loading = false,
  onNavigate,
}: DashboardViewProps) {
  const todayIso = getTodayIso();
  const todayDow = getTodayDayOfWeek();

  const todayPlan = weeklyPlan.find((p) => p.day_of_week === todayDow);
  const todayRoutine = todayPlan?.routine_id
    ? routines.find((r) => r.id === todayPlan.routine_id) ?? null
    : null;
  const todayWorkoutLog = workoutLogs.find((log) => log.log_date === todayIso);

  const calGoal = settings?.daily_calories_goal ?? 2200;
  const protGoal = settings?.daily_protein_goal ?? 150;
  const carbsGoal = settings?.daily_carbs_goal ?? 220;
  const fatGoal = settings?.daily_fat_goal ?? 70;
  const weeklyGoal = settings?.weekly_workout_goal ?? 4;

  const totals = foodLogs.reduce(
    (acc, item) => ({
      calories: acc.calories + Number(item.calories || 0),
      protein: acc.protein + Number(item.protein || 0),
      carbs: acc.carbs + Number(item.carbs || 0),
      fat: acc.fat + Number(item.fat || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const remainingCalories = Math.max(0, Math.round(calGoal - totals.calories));

  return (
    <div className="space-y-6">
      {/* Streak & weekly workout goal */}
      <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
        <div className="flex items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <Flame className="h-5 w-5 text-terracotta shrink-0" strokeWidth={1.75} />
            <div>
              <p className="text-sm font-medium text-ink">Racha actual</p>
              <p className="text-xs text-stone">
                Mejor racha:{' '}
                <span className="font-mono tabular-nums text-ink">
                  {streak.bestStreak}
                </span>{' '}
                {streak.bestStreak === 1 ? 'día' : 'días'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="font-mono tabular-nums text-2xl font-semibold text-ink">
              {streak.currentStreak}
            </span>
            <span className="ml-1 text-xs text-stone">
              {streak.currentStreak === 1 ? 'día' : 'días'}
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <ProgressBar
            label="Sesiones esta semana"
            value={streak.weeklyCompleted}
            max={weeklyGoal}
            valueLabel={`${streak.weeklyCompleted} / ${weeklyGoal}`}
            tone={streak.weeklyCompleted >= weeklyGoal ? 'success' : 'terracotta'}
            size="sm"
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
                <div>
                  <p className="text-base font-semibold text-ink">
                    {todayRoutine.name}
                  </p>
                  <p className="text-xs text-stone mt-0.5">
                    {todayRoutine.category ? `${todayRoutine.category} · ` : ''}
                    <span className="font-mono tabular-nums">
                      {todayRoutine.estimated_minutes} min
                    </span>{' '}
                    ·{' '}
                    <span className="font-mono tabular-nums">
                      {todayRoutine.exercises.length}
                    </span>{' '}
                    ejercicios
                  </p>
                </div>
                <Dumbbell
                  className="h-5 w-5 text-terracotta shrink-0"
                  strokeWidth={1.75}
                />
              </div>
              <Button
                variant="accent"
                fullWidth
                onClick={() => onNavigate('entreno')}
              >
                Iniciar entreno
              </Button>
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
          <button
            type="button"
            onClick={() => onNavigate('nutricion')}
            className="min-h-[44px] -my-2 px-2 inline-flex items-center gap-1 text-xs font-medium text-stone hover:text-ink transition-colors"
          >
            <span>Ver diario</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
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
              Restantes:{' '}
              <span className="font-mono tabular-nums font-medium text-ink">
                {remainingCalories} kcal
              </span>
            </span>
          </div>

          <ProgressBar
            value={totals.calories}
            max={calGoal}
            tone="terracotta"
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
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="primary"
          fullWidth
          leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => onNavigate('nutricion')}
        >
          Registrar comida
        </Button>
        <Button
          variant="secondary"
          fullWidth
          leftIcon={<Utensils className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => onNavigate('nutricion')}
        >
          Recetas
        </Button>
      </div>
    </div>
  );
}
