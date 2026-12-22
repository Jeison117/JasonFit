import { useState } from 'react';
import { AppShell, type AppTab } from './components/layout/AppShell';
import { DashboardView } from './features/dashboard/DashboardView';
import {
  NutritionView,
  QuickAddFoodSheet,
  useNutrition,
} from './features/nutrition';
import { getSuggestedMealType } from './features/nutrition/constants';
import { SettingsView } from './features/settings/SettingsView';
import {
  GuidedWorkoutModal,
  TrainingView,
  WorkoutLoggerSheet,
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
  loadActiveWorkoutSession,
  saveActiveWorkoutSession,
  useTraining,
  type ActiveWorkoutSession,
} from './features/training';
import { useSettings } from './hooks/useSettings';
import { unlockIosAudio } from './lib/audio';
import type { Routine } from './types/database';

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

          <WorkoutLoggerSheet
            open={homeLoggerOpen}
            onClose={() => setHomeLoggerOpen(false)}
            routines={training.routines}
            initialRoutine={homeLoggerRoutine}
            onSave={async (input) => {
              await training.logWorkout(input);
            }}
          />
        </>
      )}

      {activeTab === 'entreno' && (
        <TrainingView
          training={training}
          onStartGuidedWorkout={handleStartGuidedWorkout}
        />
      )}

      {activeTab === 'nutricion' && (
        <NutritionView settings={settings} nutrition={nutrition} />
      )}

      {activeTab === 'ajustes' && (
        <SettingsView
          settings={settings}
          loading={settingsLoading}
          saving={settingsSaving}
          error={settingsError}
          onSave={updateSettings}
        />
      )}

      <GuidedWorkoutModal
        session={activeGuidedSession}
        onUpdateSession={handleUpdateGuidedSession}
        onDiscardSession={handleDiscardGuidedSession}
        onFinishWorkout={async (input) => {
          await training.logWorkout(input);
        }}
        onCloseCompleted={handleCloseCompletedGuided}
      />
    </AppShell>
  );
}

export default App;
