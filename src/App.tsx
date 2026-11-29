import { useEffect, useState } from 'react';
import { AppShell, type AppTab } from './components/layout/AppShell';
import { DashboardView } from './features/dashboard/DashboardView';
import { NutritionView, useNutrition } from './features/nutrition';
import { SettingsView } from './features/settings/SettingsView';
import { TrainingView, useTraining } from './features/training';
import { useSettings } from './hooks/useSettings';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('hoy');

  const {
    settings,
    loading: settingsLoading,
    saving: settingsSaving,
    error: settingsError,
    updateSettings,
  } = useSettings();

  const training = useTraining(settings?.weekly_workout_goal ?? 4);
  const nutrition = useNutrition();

  const refreshTraining = training.refresh;
  const refreshNutrition = nutrition.refresh;

  useEffect(() => {
    if (activeTab === 'hoy') {
      void refreshTraining();
      void refreshNutrition();
    }
  }, [activeTab, refreshTraining, refreshNutrition]);

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'hoy' && (
        <DashboardView
          settings={settings}
          routines={training.routines}
          weeklyPlan={training.weeklyPlan}
          workoutLogs={training.workoutLogs}
          foodLogs={nutrition.foodLogs}
          streak={{
            currentStreak: training.streakStats.currentStreak,
            bestStreak: training.streakStats.bestStreak,
            weeklyCompleted: training.weeklyCompliance.completedThisWeek,
            weeklyPlanned: training.weeklyCompliance.plannedThisWeek,
          }}
          loading={training.loading || nutrition.loading || settingsLoading}
          onNavigate={setActiveTab}
        />
      )}

      {activeTab === 'entreno' && (
        <TrainingView weeklyWorkoutGoal={settings?.weekly_workout_goal} />
      )}

      {activeTab === 'nutricion' && <NutritionView settings={settings} />}

      {activeTab === 'ajustes' && (
        <SettingsView
          settings={settings}
          loading={settingsLoading}
          saving={settingsSaving}
          error={settingsError}
          onSave={updateSettings}
        />
      )}
    </AppShell>
  );
}

export default App;
