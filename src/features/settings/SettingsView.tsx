import { useEffect, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { Button, Input } from '../../components/ui';
import type { UserSettingsPatch } from '../../hooks/useSettings';
import type { UserSettings } from '../../types/database';

export interface SettingsViewProps {
  settings: UserSettings | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  onSave: (patch: Partial<UserSettingsPatch>) => Promise<boolean>;
}

export function SettingsView({
  settings,
  loading,
  saving,
  error,
  onSave,
}: SettingsViewProps) {
  const [calories, setCalories] = useState('2200');
  const [protein, setProtein] = useState('150');
  const [carbs, setCarbs] = useState('220');
  const [fat, setFat] = useState('70');
  const [weeklyWorkouts, setWeeklyWorkouts] = useState('4');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setCalories(String(settings.daily_calories_goal));
    setProtein(String(settings.daily_protein_goal));
    setCarbs(String(settings.daily_carbs_goal));
    setFat(String(settings.daily_fat_goal));
    setWeeklyWorkouts(String(settings.weekly_workout_goal));
  }, [settings]);

  const parsedCalories = Number(calories) || 0;
  const parsedProtein = Number(protein) || 0;
  const parsedCarbs = Number(carbs) || 0;
  const parsedFat = Number(fat) || 0;
  const parsedWeekly = Number(weeklyWorkouts) || 0;

  const macroCalories = parsedProtein * 4 + parsedCarbs * 4 + parsedFat * 9;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setValidationError(null);
    setSavedToast(false);

    if (parsedCalories < 500 || parsedCalories > 10000) {
      setValidationError('Las calorías diarias deben estar entre 500 y 10 000 kcal.');
      return;
    }
    if (parsedProtein < 0 || parsedCarbs < 0 || parsedFat < 0) {
      setValidationError('Los macronutrientes no pueden ser negativos.');
      return;
    }
    if (parsedWeekly < 1 || parsedWeekly > 7) {
      setValidationError('La meta semanal debe ser entre 1 y 7 sesiones.');
      return;
    }

    const ok = await onSave({
      daily_calories_goal: Math.round(parsedCalories),
      daily_protein_goal: Math.round(parsedProtein),
      daily_carbs_goal: Math.round(parsedCarbs),
      daily_fat_goal: Math.round(parsedFat),
      weekly_workout_goal: Math.round(parsedWeekly),
    });

    if (ok) {
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 3000);
    }
  };

  if (loading && !settings) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink">
            Ajustes
          </h1>
          <p className="text-sm text-stone">Cargando objetivos…</p>
        </div>
        <div className="h-64 rounded-card border border-hairline bg-surface animate-pulse" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-sans text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink">
          Ajustes
        </h1>
        <p className="text-sm text-stone">
          Define tus metas diarias de nutrición y tu objetivo semanal de entreno.
        </p>
      </header>

      <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
        <div className="px-4 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Nutrición diaria</h2>
        </div>

        <div className="p-4 space-y-4">
          <Input
            label="Calorías objetivo"
            type="number"
            inputMode="numeric"
            min={500}
            max={10000}
            step={10}
            unit="kcal"
            numeric
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            required
          />

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Proteína"
              type="number"
              inputMode="numeric"
              min={0}
              max={600}
              unit="g"
              numeric
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              required
            />
            <Input
              label="Carbs"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              unit="g"
              numeric
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              required
            />
            <Input
              label="Grasas"
              type="number"
              inputMode="numeric"
              min={0}
              max={400}
              unit="g"
              numeric
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center justify-between pt-1 text-xs text-stone">
            <span>Equivalente por macros</span>
            <span className="font-mono tabular-nums text-ink">
              {macroCalories} kcal
            </span>
          </div>
        </div>
      </section>

      <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
        <div className="px-4 py-3.5">
          <h2 className="text-sm font-semibold text-ink">Entrenamiento</h2>
        </div>

        <div className="p-4">
          <Input
            label="Meta semanal de sesiones"
            type="number"
            inputMode="numeric"
            min={1}
            max={7}
            unit="días"
            numeric
            hint="Días de entrenamiento que planeas completar cada semana."
            value={weeklyWorkouts}
            onChange={(e) => setWeeklyWorkouts(e.target.value)}
            required
          />
        </div>
      </section>

      {(validationError || error) && (
        <p className="text-sm text-danger" role="alert">
          {validationError ?? error}
        </p>
      )}

      <div className="space-y-3">
        <Button type="submit" variant="accent" size="lg" fullWidth loading={saving}>
          Guardar objetivos
        </Button>

        {savedToast && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-center gap-1.5 text-sm font-medium text-success"
          >
            <Check className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Objetivos actualizados</span>
          </div>
        )}
      </div>
    </form>
  );
}
