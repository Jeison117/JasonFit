import { ProgressBar } from '../../components/ui';
import type { DailyMacroTotals } from '../../hooks/useNutrition';
import type { UserSettings } from '../../types/database';
import { formatMacroValue } from './constants';

export interface DailyCaloriesSummaryProps {
  totals: DailyMacroTotals;
  settings?: UserSettings | null;
}

const DEFAULT_GOALS = {
  calories: 2200,
  protein: 150,
  carbs: 220,
  fat: 70,
};

export function DailyCaloriesSummary({
  totals,
  settings,
}: DailyCaloriesSummaryProps) {
  const caloriesGoal = settings?.daily_calories_goal ?? DEFAULT_GOALS.calories;
  const proteinGoal = settings?.daily_protein_goal ?? DEFAULT_GOALS.protein;
  const carbsGoal = settings?.daily_carbs_goal ?? DEFAULT_GOALS.carbs;
  const fatGoal = settings?.daily_fat_goal ?? DEFAULT_GOALS.fat;

  const remaining = caloriesGoal - totals.calories;
  const isOver = remaining < 0;

  return (
    <section className="rounded-card border border-hairline bg-surface divide-y divide-hairline">
      <div className="px-4 py-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-stone">Calorías del día</p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-2xl font-semibold text-ink">
                {Math.round(totals.calories)}
              </span>
              <span className="font-mono tabular-nums text-sm text-stone">
                / {caloriesGoal} kcal
              </span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs text-stone">
              {isOver ? 'Excedido' : 'Restantes'}
            </p>
            <p
              className={[
                'font-mono tabular-nums text-sm font-semibold',
                isOver ? 'text-danger' : 'text-ink',
              ].join(' ')}
            >
              {Math.abs(Math.round(remaining))} kcal
            </p>
          </div>
        </div>

        <ProgressBar
          value={totals.calories}
          max={caloriesGoal}
          tone={isOver ? 'danger' : 'terracotta'}
          size="md"
          ariaLabel="Calorías del día"
        />
      </div>

      <div className="grid grid-cols-3 gap-3 px-4 py-3.5">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-ink">Proteína</p>
          <p className="font-mono tabular-nums text-xs text-stone">
            {formatMacroValue(totals.protein)} / {proteinGoal} g
          </p>
          <ProgressBar
            value={totals.protein}
            max={proteinGoal}
            tone="protein"
            size="sm"
            ariaLabel="Proteína diaria"
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-ink">Carbs</p>
          <p className="font-mono tabular-nums text-xs text-stone">
            {formatMacroValue(totals.carbs)} / {carbsGoal} g
          </p>
          <ProgressBar
            value={totals.carbs}
            max={carbsGoal}
            tone="carbs"
            size="sm"
            ariaLabel="Carbohidratos diarios"
          />
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-ink">Grasas</p>
          <p className="font-mono tabular-nums text-xs text-stone">
            {formatMacroValue(totals.fat)} / {fatGoal} g
          </p>
          <ProgressBar
            value={totals.fat}
            max={fatGoal}
            tone="fat"
            size="sm"
            ariaLabel="Grasas diarias"
          />
        </div>
      </div>
    </section>
  );
}
