import { Plus, Trash2, Utensils } from 'lucide-react';
import type { FoodLog, MealType } from '../../types/database';
import { MEAL_OPTIONS, formatMacroValue } from './constants';

export interface MealLogListProps {
  logs: FoodLog[];
  onAddForMeal: (mealType: MealType) => void;
  onDeleteLog: (id: string) => void;
  busy?: boolean;
}

export function MealLogList({
  logs,
  onAddForMeal,
  onDeleteLog,
  busy = false,
}: MealLogListProps) {
  return (
    <div className="space-y-3">
      {MEAL_OPTIONS.map(({ value: mealType, label }) => {
        const mealLogs = logs.filter((item) => item.meal_type === mealType);
        const mealCalories = mealLogs.reduce(
          (sum, item) => sum + Math.round(Number(item.calories || 0)),
          0
        );

        return (
          <section
            key={mealType}
            className="rounded-card border border-hairline bg-surface divide-y divide-hairline overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 pl-4 pr-2 py-2">
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h3 className="text-sm font-semibold text-ink">{label}</h3>
                <span className="font-mono tabular-nums text-xs text-stone">
                  {mealCalories} kcal
                </span>
              </div>

              <button
                type="button"
                onClick={() => onAddForMeal(mealType)}
                disabled={busy}
                aria-label={`Agregar comida a ${label}`}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-terracotta hover:bg-subtle transition-colors disabled:opacity-50"
              >
                <Plus className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            {mealLogs.length === 0 ? (
              <div className="px-4 py-3 text-xs text-stone">
                Sin alimentos registrados
              </div>
            ) : (
              mealLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 pl-4 pr-2 py-2.5"
                >
                  {entry.image_url ? (
                    <img
                      src={entry.image_url}
                      alt={entry.name}
                      width={40}
                      height={40}
                      loading="lazy"
                      decoding="async"
                      className="h-10 w-10 shrink-0 rounded-lg object-cover border border-hairline"
                    />
                  ) : (
                    <div
                      className="h-10 w-10 shrink-0 rounded-lg bg-subtle flex items-center justify-center text-stone"
                      aria-hidden="true"
                    >
                      <Utensils className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-ink">
                        {entry.name}
                      </p>
                      <span className="shrink-0 font-mono tabular-nums text-sm font-semibold text-ink">
                        {Math.round(Number(entry.calories))} kcal
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-stone font-mono tabular-nums">
                      {entry.entry_type !== 'quick' && (
                        <span>
                          {formatMacroValue(entry.quantity)}{' '}
                          {entry.entry_type === 'recipe' ? 'porc.' : '×'}
                        </span>
                      )}
                      <span className="text-protein">
                        P {formatMacroValue(entry.protein)}g
                      </span>
                      <span className="text-carbs">
                        C {formatMacroValue(entry.carbs)}g
                      </span>
                      <span className="text-fat">
                        G {formatMacroValue(entry.fat)}g
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLog(entry.id)}
                    disabled={busy}
                    aria-label={`Eliminar ${entry.name}`}
                    className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
