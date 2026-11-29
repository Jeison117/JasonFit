import { useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Button, Tabs } from '../../components/ui';
import { useTraining, type RoutineInput } from '../../hooks/useTraining';
import type { Routine } from '../../types/database';
import { ComplianceCalendar } from './ComplianceCalendar';
import { RoutineFormSheet } from './RoutineFormSheet';
import { RoutineList } from './RoutineList';
import { StreakBanner } from './StreakBanner';
import { TodayWorkoutCard } from './TodayWorkoutCard';
import { WeeklyPlanner } from './WeeklyPlanner';
import { WorkoutLoggerSheet } from './WorkoutLoggerSheet';

type TrainingSubTab = 'plan' | 'rutinas' | 'historial';

export interface TrainingViewProps {
  weeklyWorkoutGoal?: number;
}

export function TrainingView({ weeklyWorkoutGoal = 4 }: TrainingViewProps) {
  const {
    routines,
    weeklyPlan,
    workoutLogs,
    streakStats,
    weeklyCompliance,
    loading,
    error,
    refresh,
    createRoutine,
    updateRoutine,
    deleteRoutine,
    updateWeeklyPlanDay,
    logWorkout,
    deleteWorkoutLog,
  } = useTraining(weeklyWorkoutGoal);

  const [activeSubTab, setActiveSubTab] = useState<TrainingSubTab>('plan');
  const [routineSheetOpen, setRoutineSheetOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [loggerRoutine, setLoggerRoutine] = useState<Routine | null>(null);

  const handleOpenCreateRoutine = () => {
    setEditingRoutine(null);
    setRoutineSheetOpen(true);
  };

  const handleOpenEditRoutine = (routine: Routine) => {
    setEditingRoutine(routine);
    setRoutineSheetOpen(true);
  };

  const handleSaveRoutine = async (input: RoutineInput, editingId?: string) => {
    if (editingId) {
      await updateRoutine(editingId, input);
    } else {
      await createRoutine(input);
    }
  };

  const handleStartLog = (routine: Routine | null) => {
    setLoggerRoutine(routine);
    setLoggerOpen(true);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <h1 className="font-sans font-semibold text-2xl tracking-[-0.02em] text-ink leading-none">
          Entreno
        </h1>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" strokeWidth={1.75} />}
          onClick={() => handleStartLog(null)}
        >
          Registrar
        </Button>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-card bg-surface border border-danger/40 p-4 flex items-center justify-between gap-3"
        >
          <p className="text-xs text-danger">{error}</p>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />}
            onClick={() => void refresh()}
          >
            Reintentar
          </Button>
        </div>
      )}

      {loading && routines.length === 0 && workoutLogs.length === 0 ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-card bg-subtle" />
          <div className="h-28 rounded-card bg-subtle" />
          <div className="h-11 rounded-xl bg-subtle" />
        </div>
      ) : (
        <>
          <StreakBanner
            streakStats={streakStats}
            weeklyCompliance={weeklyCompliance}
          />

          <TodayWorkoutCard
            weeklyPlan={weeklyPlan}
            routines={routines}
            workoutLogs={workoutLogs}
            onStartLog={handleStartLog}
          />

          <Tabs<TrainingSubTab>
            value={activeSubTab}
            onChange={setActiveSubTab}
            items={[
              { value: 'plan', label: 'Plan semanal' },
              { value: 'rutinas', label: 'Rutinas', badge: routines.length },
              { value: 'historial', label: 'Historial' },
            ]}
          />

          {activeSubTab === 'plan' && (
            <WeeklyPlanner
              weeklyPlan={weeklyPlan}
              routines={routines}
              onSaveDay={updateWeeklyPlanDay}
            />
          )}

          {activeSubTab === 'rutinas' && (
            <RoutineList
              routines={routines}
              onCreate={handleOpenCreateRoutine}
              onEdit={handleOpenEditRoutine}
              onDelete={deleteRoutine}
              onLogRoutine={handleStartLog}
            />
          )}

          {activeSubTab === 'historial' && (
            <ComplianceCalendar
              workoutLogs={workoutLogs}
              weeklyPlan={weeklyPlan}
              onDeleteLog={deleteWorkoutLog}
            />
          )}
        </>
      )}

      <RoutineFormSheet
        open={routineSheetOpen}
        onClose={() => setRoutineSheetOpen(false)}
        initialRoutine={editingRoutine}
        onSave={handleSaveRoutine}
      />

      <WorkoutLoggerSheet
        open={loggerOpen}
        onClose={() => setLoggerOpen(false)}
        routines={routines}
        initialRoutine={loggerRoutine}
        onSave={async (input) => {
          await logWorkout(input);
        }}
      />
    </div>
  );
}
