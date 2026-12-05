import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Plus } from 'lucide-react';
import { Button, Tabs } from '../../components/ui';
import {
  getTodayISO,
  type IngredientInput,
  type RecipeIngredientDraft,
  type RecipeInput,
  type useNutrition,
} from '../../hooks/useNutrition';
import type {
  EntryType,
  Ingredient,
  MealType,
  Recipe,
  UserSettings,
} from '../../types/database';
import { formatSpanishDate, getSuggestedMealType } from './constants';
import { DailyCaloriesSummary } from './DailyCaloriesSummary';
import { IngredientFormSheet } from './IngredientFormSheet';
import { IngredientList } from './IngredientList';
import { MealLogList } from './MealLogList';
import { QuickAddFoodSheet } from './QuickAddFoodSheet';
import { RecipeBuilderSheet } from './RecipeBuilderSheet';
import { RecipeList } from './RecipeList';

type NutritionSection = 'registro' | 'alimentos' | 'recetas';

export interface NutritionViewProps {
  settings?: UserSettings | null;
  nutrition: ReturnType<typeof useNutrition>;
}

export function NutritionView({ settings = null, nutrition }: NutritionViewProps) {
  const {
    selectedDate,
    setSelectedDate,
    goToPrevDay,
    goToNextDay,
    foodLogs,
    ingredients,
    recipes,
    recipeIngredients,
    dailyTotals,
    loading,
    logsLoading,
    saving,
    error,
    logIngredient,
    logRecipe,
    logQuickEntry,
    deleteFoodLog,
    createIngredient,
    updateIngredient,
    deleteIngredient,
    createRecipe,
    updateRecipe,
    deleteRecipe,
  } = nutrition;

  const [section, setSection] = useState<NutritionSection>('registro');

  // Quick add food sheet state
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMeal, setQuickAddMeal] = useState<MealType>('desayuno');
  const [quickAddMode, setQuickAddMode] = useState<EntryType>('ingredient');
  const [preselectedIngredient, setPreselectedIngredient] =
    useState<Ingredient | null>(null);
  const [preselectedRecipe, setPreselectedRecipe] = useState<Recipe | null>(
    null
  );

  // Ingredient sheet state
  const [ingredientSheetOpen, setIngredientSheetOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] =
    useState<Ingredient | null>(null);

  // Recipe sheet state
  const [recipeSheetOpen, setRecipeSheetOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const todayISO = getTodayISO();

  const editingRecipeItems = useMemo(() => {
    if (!editingRecipe) return [];
    return recipeIngredients.filter((ri) => ri.recipe_id === editingRecipe.id);
  }, [editingRecipe, recipeIngredients]);

  const openQuickAddForMeal = (mealType: MealType) => {
    setQuickAddMeal(mealType);
    setQuickAddMode('ingredient');
    setPreselectedIngredient(null);
    setPreselectedRecipe(null);
    setQuickAddOpen(true);
  };

  const openQuickAddForIngredient = (ingredient: Ingredient) => {
    setQuickAddMeal('almuerzo');
    setQuickAddMode('ingredient');
    setPreselectedIngredient(ingredient);
    setPreselectedRecipe(null);
    setQuickAddOpen(true);
  };

  const openQuickAddForRecipe = (recipe: Recipe) => {
    setQuickAddMeal('almuerzo');
    setQuickAddMode('recipe');
    setPreselectedIngredient(null);
    setPreselectedRecipe(recipe);
    setQuickAddOpen(true);
  };

  const handleSaveIngredient = async (
    input: IngredientInput,
    existingId?: string,
    previousImageKey?: string | null
  ) => {
    if (existingId) {
      await updateIngredient(existingId, input, previousImageKey);
    } else {
      await createIngredient(input);
    }
  };

  const handleSaveRecipe = async (
    input: RecipeInput,
    items: RecipeIngredientDraft[],
    existingId?: string,
    previousImageKey?: string | null
  ) => {
    if (existingId) {
      await updateRecipe(existingId, input, items, previousImageKey);
    } else {
      await createRecipe(input, items);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-sans text-2xl font-semibold leading-none tracking-[-0.02em] text-ink">
          Nutrición
        </h1>
        <Button
          variant="accent"
          size="sm"
          onClick={() => openQuickAddForMeal(getSuggestedMealType())}
          leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
        >
          Registrar
        </Button>
      </div>

      <Tabs<NutritionSection>
        fullWidth
        value={section}
        onChange={setSection}
        items={[
          { value: 'registro', label: 'Diario' },
          { value: 'alimentos', label: 'Alimentos' },
          { value: 'recetas', label: 'Recetas' },
        ]}
      />

      {error && (
        <div
          role="alert"
          className="rounded-card border border-danger/40 bg-surface px-4 py-3 text-xs text-danger"
        >
          {error}
        </div>
      )}

      {section === 'registro' && (
        <div className="space-y-5">
          {/* Date selector */}
          <div className="flex items-center justify-between rounded-card border border-hairline bg-surface px-1.5 py-1">
            <button
              type="button"
              onClick={goToPrevDay}
              aria-label="Día anterior"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle transition-colors"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate(todayISO)}
              className="min-h-[44px] px-3 flex flex-col items-center justify-center rounded-xl hover:bg-subtle transition-colors"
            >
              <span className="text-sm font-semibold text-ink">
                {formatSpanishDate(selectedDate, todayISO)}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-stone">
                {selectedDate}
              </span>
            </button>

            <button
              type="button"
              onClick={goToNextDay}
              aria-label="Día siguiente"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle transition-colors"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>

          <DailyCaloriesSummary totals={dailyTotals} settings={settings} />

          {loading ? (
            <div className="rounded-card border border-hairline bg-surface px-4 py-8 text-center text-sm text-stone">
              Cargando registro del día…
            </div>
          ) : (
            <div className="relative space-y-3">
              {logsLoading && (
                <div className="flex items-center justify-center gap-1.5 text-xs text-stone">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Actualizando día…</span>
                </div>
              )}
              <MealLogList
                logs={foodLogs}
                onAddForMeal={openQuickAddForMeal}
                onDeleteLog={(id) => {
                  void deleteFoodLog(id);
                }}
                busy={saving}
              />
            </div>
          )}
        </div>
      )}

      {section === 'alimentos' && (
        <IngredientList
          ingredients={ingredients}
          onCreate={() => {
            setEditingIngredient(null);
            setIngredientSheetOpen(true);
          }}
          onEdit={(item) => {
            setEditingIngredient(item);
            setIngredientSheetOpen(true);
          }}
          onDelete={(item) => {
            void deleteIngredient(item);
          }}
          onQuickLog={openQuickAddForIngredient}
          busy={saving}
        />
      )}

      {section === 'recetas' && (
        <RecipeList
          recipes={recipes}
          recipeIngredients={recipeIngredients}
          onCreate={() => {
            setEditingRecipe(null);
            setRecipeSheetOpen(true);
          }}
          onEdit={(rec) => {
            setEditingRecipe(rec);
            setRecipeSheetOpen(true);
          }}
          onDelete={(rec) => {
            void deleteRecipe(rec);
          }}
          onQuickLog={openQuickAddForRecipe}
          busy={saving}
        />
      )}

      <QuickAddFoodSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        defaultMealType={quickAddMeal}
        initialMode={quickAddMode}
        preselectedIngredient={preselectedIngredient}
        preselectedRecipe={preselectedRecipe}
        ingredients={ingredients}
        recipes={recipes}
        onLogIngredient={logIngredient}
        onLogRecipe={logRecipe}
        onLogQuick={logQuickEntry}
        saving={saving}
      />

      <IngredientFormSheet
        open={ingredientSheetOpen}
        onClose={() => {
          setIngredientSheetOpen(false);
          setEditingIngredient(null);
        }}
        ingredient={editingIngredient}
        onSave={handleSaveIngredient}
        saving={saving}
      />

      <RecipeBuilderSheet
        open={recipeSheetOpen}
        onClose={() => {
          setRecipeSheetOpen(false);
          setEditingRecipe(null);
        }}
        recipe={editingRecipe}
        existingItems={editingRecipeItems}
        ingredients={ingredients}
        onSave={handleSaveRecipe}
        saving={saving}
      />
    </div>
  );
}
