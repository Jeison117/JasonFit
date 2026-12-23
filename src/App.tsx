import { lazy, Suspense, useState } from 'react';
import { AppShell, type AppTab } from './components/layout/AppShell';
import { DashboardView } from './features/dashboard/DashboardView';
import { getSuggestedMealType } from './features/nutrition/constants';
import {
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
  loadActiveWorkoutSession,
  saveActiveWorkoutSession,
  type ActiveWorkoutSession,
} from './features/training/guidedWorkoutSession';
import { useNutrition } from './hooks/useNutrition';
import { useSettings } from './hooks/useSettings';
import { useTraining } from './hooks/useTraining';
import { unlockIosAudio } from './lib/audio';
import type { Routine } from './types/database';

const TrainingView = lazy(() =>
  import('./features/training/TrainingView').then((m) => ({
    default: m.TrainingView,
  }))
);
const NutritionView = lazy(() =>
  import('./features/nutrition/NutritionView').then((m) => ({
    default: m.NutritionView,
  }))
);
const SettingsView = lazy(() =>
  import('./features/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);
const QuickAddFoodSheet = lazy(() =>
  import('./features/nutrition/QuickAddFoodSheet').then((m) => ({
    default: m.QuickAddFoodSheet,
  }))
);
const WorkoutLoggerSheet = lazy(() =>
  import('./features/training/WorkoutLoggerSheet').then((m) => ({
    default: m.WorkoutLoggerSheet,
  }))
);
const GuidedWorkoutModal = lazy(() =>
  import('./features/training/GuidedWorkoutModal').then((m) => ({
    default: m.GuidedWorkoutModal,
  }))
);

const viewFallback = (
  <div className="py-12 text-center text-sm text-stone" role="status">
    Cargando…
  </div>
);

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('hoy');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [homeLoggerOpen, setHomeLoggerOpen] = useState(false);
  const [homeLoggerRoutine, setHomeLoggerRoutine] = useState<Routine | null>(null);
  const [activeGuidedSession, setActiveGuidedSession] =
    useState<ActiveWorkoutSession | null>(() => loadActiveWorkoutSession());

  const {
    settings,
    loading: settingsLoading,
    saving: settingsSaving,
    error: settingsError,
    updateSettings,
  } = useSettings();

  const training = useTraining(settings?.weekly_workout_goal ?? 4);
  const nutrition = useNutrition();

  const handleOpenHomeWorkoutLog = (routine: Routine | null) => {
    setHomeLoggerRoutine(routine);
    setHomeLoggerOpen(true);
  };

  const handleStartGuidedWorkout = (routine: Routine) => {
    if (routine.exercises.length === 0) return;
    unlockIosAudio();
    const next = createActiveWorkoutSession(routine);
    saveActiveWorkoutSession(next);
    setActiveGuidedSession(next);
  };

  const handleUpdateGuidedSession = (next: ActiveWorkoutSession) => {
    saveActiveWorkoutSession(next);
    setActiveGuidedSession(next);
  };

  const handleDiscardGuidedSession = () => {
    clearActiveWorkoutSession();
    setActiveGuidedSession(null);
  };

  const handleCloseCompletedGuided = () => {
    clearActiveWorkoutSession();
    setActiveGuidedSession(null);
  };

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'hoy' && (
        <>
          <DashboardView
            settings={settings}
            routines={training.routines}
            weeklyPlan={training.weeklyPlan}
            workoutLogs={training.workoutLogs}
            todayFoodLogs={nutrition.todayFoodLogs}
            streak={{
              currentStreak: training.streakStats.currentStreak,
              bestStreak: training.streakStats.bestStreak,
            }}
            loading={training.loading || nutrition.loading || settingsLoading}
            onNavigate={setActiveTab}
            onQuickAddFood={() => setQuickAddOpen(true)}
            onStartWorkoutLog={handleOpenHomeWorkoutLog}
            onStartGuidedWorkout={handleStartGuidedWorkout}
          />

          {quickAddOpen && (
            <Suspense fallback={null}>
              <QuickAddFoodSheet
                open={quickAddOpen}
                onClose={() => setQuickAddOpen(false)}
                defaultMealType={getSuggestedMealType()}
                initialMode={nutrition.ingredients.length > 0 ? 'ingredient' : 'quick'}
                ingredients={nutrition.ingredients}
                recipes={nutrition.recipes}
                onLogIngredient={nutrition.logIngredient}
                onLogRecipe={nutrition.logRecipe}
                onLogQuick={nutrition.logQuickEntry}
                saving={nutrition.saving}
              />
            </Suspense>
          )}

          {homeLoggerOpen && (
            <Suspense fallback={null}>
              <WorkoutLoggerSheet
                open={homeLoggerOpen}
                onClose={() => setHomeLoggerOpen(false)}
                routines={training.routines}
                initialRoutine={homeLoggerRoutine}
                onSave={async (input) => {
                  await training.logWorkout(input);
                }}
              />
            </Suspense>
          )}
        </>
      )}

      {activeTab === 'entreno' && (
        <Suspense fallback={viewFallback}>
          <TrainingView
            training={training}
            onStartGuidedWorkout={handleStartGuidedWorkout}
          />
        </Suspense>
      )}

      {activeTab === 'nutricion' && (
        <Suspense fallback={viewFallback}>
          <NutritionView settings={settings} nutrition={nutrition} />
        </Suspense>
      )}

      {activeTab === 'ajustes' && (
        <Suspense fallback={viewFallback}>
          <SettingsView
            settings={settings}
            loading={settingsLoading}
            saving={settingsSaving}
            error={settingsError}
            onSave={updateSettings}
          />
        </Suspense>
      )}

      {activeGuidedSession && (
        <Suspense fallback={null}>
          <GuidedWorkoutModal
            session={activeGuidedSession}
            onUpdateSession={handleUpdateGuidedSession}
            onDiscardSession={handleDiscardGuidedSession}
            onFinishWorkout={async (input) => {
              await training.logWorkout(input);
            }}
            onCloseCompleted={handleCloseCompletedGuided}
          />
        </Suspense>
      )}
    </AppShell>
  );
}

export default App;
