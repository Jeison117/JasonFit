import { useId, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Flame, Search, Utensils } from 'lucide-react';
import { Button, Input, Sheet, Tabs } from '../../components/ui';
import type { QuickFoodInput } from '../../hooks/useNutrition';
import type {
  EntryType,
  Ingredient,
  MealType,
  Recipe,
} from '../../types/database';
import { MEAL_OPTIONS, formatMacroValue } from './constants';

export interface QuickAddFoodSheetProps {
  open: boolean;
  onClose: () => void;
  defaultMealType: MealType;
  initialMode?: EntryType;
  preselectedIngredient?: Ingredient | null;
  preselectedRecipe?: Recipe | null;
  ingredients: Ingredient[];
  recipes: Recipe[];
  onLogIngredient: (
    ingredient: Ingredient,
    mealType: MealType,
    quantity: number
  ) => Promise<unknown>;
  onLogRecipe: (
    recipe: Recipe,
    mealType: MealType,
    servingsCount: number
  ) => Promise<unknown>;
  onLogQuick: (input: QuickFoodInput) => Promise<unknown>;
  saving?: boolean;
}

export function QuickAddFoodSheet({
  open,
  onClose,
  defaultMealType,
  initialMode = 'ingredient',
  preselectedIngredient = null,
  preselectedRecipe = null,
  ingredients,
  recipes,
  onLogIngredient,
  onLogRecipe,
  onLogQuick,
  saving = false,
}: QuickAddFoodSheetProps) {
  const ingredientSearchId = useId();
  const recipeSearchId = useId();
  const [mode, setMode] = useState<EntryType>(initialMode);
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [search, setSearch] = useState('');

  const [selectedIngredientId, setSelectedIngredientId] = useState<string>('');
  const [ingredientQty, setIngredientQty] = useState<string>('1');

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');
  const [recipeServings, setRecipeServings] = useState<string>('1');

  const [quickName, setQuickName] = useState('');
  const [quickCalories, setQuickCalories] = useState('');
  const [quickProtein, setQuickProtein] = useState('0');
  const [quickCarbs, setQuickCarbs] = useState('0');
  const [quickFat, setQuickFat] = useState('0');
  const [formError, setFormError] = useState<string | null>(null);
  const resetKey = `${open ? '1' : '0'}|${defaultMealType}|${initialMode}|${preselectedIngredient?.id ?? ''}|${preselectedRecipe?.id ?? ''}`;
  const [prevKey, setPrevKey] = useState(resetKey);

  if (resetKey !== prevKey) {
    setPrevKey(resetKey);
    if (open) {
      setMealType(defaultMealType);
      setFormError(null);
      setSearch('');

      if (preselectedIngredient) {
        setMode('ingredient');
        setSelectedIngredientId(preselectedIngredient.id);
        setIngredientQty('1');
      } else if (preselectedRecipe) {
        setMode('recipe');
        setSelectedRecipeId(preselectedRecipe.id);
        setRecipeServings('1');
      } else {
        setMode(initialMode);
        setSelectedIngredientId(ingredients[0]?.id ?? '');
        setSelectedRecipeId(recipes[0]?.id ?? '');
        setIngredientQty('1');
        setRecipeServings('1');
      }

      setQuickName('');
      setQuickCalories('');
      setQuickProtein('0');
      setQuickCarbs('0');
      setQuickFat('0');
    }
  }

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q))
    );
  }, [ingredients, search]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((item) => item.name.toLowerCase().includes(q));
  }, [recipes, search]);

  const selectedIngredient = useMemo(
    () => ingredients.find((i) => i.id === selectedIngredientId) ?? null,
    [ingredients, selectedIngredientId]
  );

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [recipes, selectedRecipeId]
  );

  const qtyNum = Math.max(0.1, Number(ingredientQty) || 0);
  const servingsNum = Math.max(0.25, Number(recipeServings) || 0);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    try {
      if (mode === 'ingredient') {
        if (!selectedIngredient) {
          setFormError('Selecciona un ingrediente para registrar.');
          return;
        }
        const parsedQty = Number(ingredientQty);
        if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
          setFormError('Ingresa una cantidad válida mayor a 0.');
          return;
        }
        await onLogIngredient(selectedIngredient, mealType, parsedQty);
        onClose();
        return;
      }

      if (mode === 'recipe') {
        if (!selectedRecipe) {
          setFormError('Selecciona una receta para registrar.');
          return;
        }
        const parsedServings = Number(recipeServings);
        if (!Number.isFinite(parsedServings) || parsedServings <= 0) {
          setFormError('Ingresa un número de porciones válido.');
          return;
        }
        await onLogRecipe(selectedRecipe, mealType, parsedServings);
        onClose();
        return;
      }

      if (!quickName.trim()) {
        setFormError('Ingresa un nombre para la comida.');
        return;
      }
      const cal = Number(quickCalories);
      if (!Number.isFinite(cal) || cal < 0 || quickCalories === '') {
        setFormError('Ingresa las calorías.');
        return;
      }

      await onLogQuick({
        name: quickName.trim(),
        mealType,
        calories: cal,
        protein: Math.max(0, Number(quickProtein) || 0),
        carbs: Math.max(0, Number(quickCarbs) || 0),
        fat: Math.max(0, Number(quickFat) || 0),
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el registro.'
      );
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Registrar comida"
      description="Agrega un alimento, receta o entrada rápida."
      footer={
        <div className="flex gap-2.5">
          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="quick-add-food-form"
            variant="accent"
            fullWidth
            loading={saving}
          >
            Agregar
          </Button>
        </div>
      }
    >
      <form id="quick-add-food-form" onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-ink">Comida</span>
          <div className="grid grid-cols-4 gap-1.5">
            {MEAL_OPTIONS.map((opt) => {
              const active = mealType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMealType(opt.value)}
                  className={[
                    'min-h-[44px] rounded-xl border px-2 text-xs font-medium transition-colors',
                    active
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-hairline bg-surface text-ink hover:bg-subtle',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <Tabs<EntryType>
          fullWidth
          value={mode}
          onChange={(next) => {
            setMode(next);
            setFormError(null);
          }}
          items={[
            {
              value: 'ingredient',
              label: 'Alimento',
              icon: <Utensils className="h-4 w-4" strokeWidth={1.75} />,
            },
            {
              value: 'recipe',
              label: 'Receta',
              icon: <BookOpen className="h-4 w-4" strokeWidth={1.75} />,
            },
            {
              value: 'quick',
              label: 'Rápido',
              icon: <Flame className="h-4 w-4" strokeWidth={1.75} />,
            },
          ]}
        />

        {mode === 'ingredient' && (
          <div className="space-y-3">
            <search className="relative block">
              <label htmlFor={ingredientSearchId} className="sr-only">
                Buscar ingredientes
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                id={ingredientSearchId}
                type="search"
                enterKeyHint="search"
                autoCorrect="off"
                placeholder="Buscar ingrediente…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 border-[#62626C]"
              />
            </search>

            {filteredIngredients.length === 0 ? (
              <p className="rounded-card border border-hairline bg-subtle/50 px-4 py-4 text-center text-sm text-stone">
                No hay ingredientes disponibles.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-card border border-hairline divide-y divide-hairline">
                {filteredIngredients.map((item) => {
                  const isSelected = item.id === selectedIngredientId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedIngredientId(item.id)}
                      className={[
                        'w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                        isSelected ? 'bg-subtle' : 'bg-surface hover:bg-subtle/60',
                      ].join(' ')}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {item.name}
                        </p>
                        <p className="text-xs text-stone font-mono tabular-nums">
                          {item.serving_size} {item.serving_unit}
                          {item.brand ? ` · ${item.brand}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono tabular-nums text-xs font-semibold text-ink">
                        {item.calories} kcal
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedIngredient && (
              <div className="rounded-card border border-hairline bg-subtle/40 p-3 space-y-2.5">
                <Input
                  label={`Cantidad (porciones de ${selectedIngredient.serving_size} ${selectedIngredient.serving_unit})`}
                  type="number"
                  step="any"
                  min="0.1"
                  numeric
                  unit="×"
                  value={ingredientQty}
                  onChange={(e) => setIngredientQty(e.target.value)}
                />
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-stone">
                  <span>
                    Total: {Math.round(selectedIngredient.calories * qtyNum)} kcal
                  </span>
                  <span>
                    P {formatMacroValue(selectedIngredient.protein * qtyNum)}g · C{' '}
                    {formatMacroValue(selectedIngredient.carbs * qtyNum)}g · G{' '}
                    {formatMacroValue(selectedIngredient.fat * qtyNum)}g
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'recipe' && (
          <div className="space-y-3">
            <search className="relative block">
              <label htmlFor={recipeSearchId} className="sr-only">
                Buscar recetas
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                id={recipeSearchId}
                type="search"
                enterKeyHint="search"
                autoCorrect="off"
                placeholder="Buscar receta…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 border-[#62626C]"
              />
            </search>

            {filteredRecipes.length === 0 ? (
              <p className="rounded-card border border-hairline bg-subtle/50 px-4 py-4 text-center text-sm text-stone">
                No hay recetas disponibles.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded-card border border-hairline divide-y divide-hairline">
                {filteredRecipes.map((rec) => {
                  const isSelected = rec.id === selectedRecipeId;
                  const perServing = Math.round(
                    rec.total_calories / Math.max(1, rec.servings)
                  );
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedRecipeId(rec.id)}
                      className={[
                        'w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                        isSelected ? 'bg-subtle' : 'bg-surface hover:bg-subtle/60',
                      ].join(' ')}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {rec.name}
                        </p>
                        <p className="text-xs text-stone font-mono tabular-nums">
                          {rec.servings} porciones totales
                        </p>
                      </div>
                      <span className="shrink-0 font-mono tabular-nums text-xs font-semibold text-ink">
                        {perServing} kcal/porc.
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {selectedRecipe && (
              <div className="rounded-card border border-hairline bg-subtle/40 p-3 space-y-2.5">
                <Input
                  label="Porciones a registrar"
                  type="number"
                  step="any"
                  min="0.25"
                  numeric
                  unit="porc."
                  value={recipeServings}
                  onChange={(e) => setRecipeServings(e.target.value)}
                />
                {(() => {
                  const factor =
                    servingsNum / Math.max(1, selectedRecipe.servings);
                  return (
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-stone">
                      <span>
                        Total:{' '}
                        {Math.round(selectedRecipe.total_calories * factor)} kcal
                      </span>
                      <span>
                        P {formatMacroValue(selectedRecipe.total_protein * factor)}g
                        · C {formatMacroValue(selectedRecipe.total_carbs * factor)}g
                        · G {formatMacroValue(selectedRecipe.total_fat * factor)}g
                      </span>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {mode === 'quick' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <Input
                  label="Nombre"
                  placeholder="Ej. Café con leche…"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  required
                />
              </div>
              <Input
                label="Calorías"
                type="number"
                min="0"
                step="1"
                numeric
                unit="kcal"
                placeholder="0"
                value={quickCalories}
                onChange={(e) => setQuickCalories(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="Proteína"
                type="number"
                min="0"
                step="0.1"
                numeric
                unit="g"
                value={quickProtein}
                onChange={(e) => setQuickProtein(e.target.value)}
              />
              <Input
                label="Carbs"
                type="number"
                min="0"
                step="0.1"
                numeric
                unit="g"
                value={quickCarbs}
                onChange={(e) => setQuickCarbs(e.target.value)}
              />
              <Input
                label="Grasas"
                type="number"
                min="0"
                step="0.1"
                numeric
                unit="g"
                value={quickFat}
                onChange={(e) => setQuickFat(e.target.value)}
              />
            </div>
          </div>
        )}

        {formError && (
          <p className="text-xs font-medium text-danger" role="alert">
            {formError}
          </p>
        )}
      </form>
    </Sheet>
  );
}
