import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { readCache, writeCache } from '../lib/cache';
import { deleteMedia } from '../lib/storage';
import type {
  FoodLog,
  Ingredient,
  MealType,
  Recipe,
  RecipeIngredient,
} from '../types/database';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateISO(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export interface IngredientInput {
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  image_url: string | null;
  image_key: string | null;
}

export interface RecipeInput {
  name: string;
  description: string | null;
  servings: number;
  total_calories: number;
  total_protein: number;
  total_fat: number;
  total_carbs: number;
  image_url: string | null;
  image_key: string | null;
}

export interface RecipeIngredientDraft {
  ingredient_id: string;
  quantity: number;
}

export interface QuickFoodInput {
  name: string;
  mealType: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  date?: string;
}

export interface DailyMacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface NutritionCatalogCache {
  ingredients: Ingredient[];
  recipes: Recipe[];
  recipeIngredients: RecipeIngredient[];
}

const CATALOG_CACHE_KEY = 'nutrition:catalog';
const TODAY_LOGS_CACHE_KEY = 'nutrition:todayLogs';

function computeTotalsFromLogs(logs: FoodLog[]): DailyMacroTotals {
  return logs.reduce<DailyMacroTotals>(
    (acc, item) => ({
      calories: Math.round(acc.calories + Number(item.calories || 0)),
      protein: roundOne(acc.protein + Number(item.protein || 0)),
      carbs: roundOne(acc.carbs + Number(item.carbs || 0)),
      fat: roundOne(acc.fat + Number(item.fat || 0)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export function useNutrition(initialDate?: string) {
  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDate] = useState<string>(
    () => initialDate ?? todayISO
  );

  const cachedCatalog = readCache<NutritionCatalogCache>(CATALOG_CACHE_KEY);
  const cachedTodayLogs = readCache<{ date: string; logs: FoodLog[] }>(TODAY_LOGS_CACHE_KEY);
  const initialTodayLogs =
    cachedTodayLogs && cachedTodayLogs.date === todayISO ? cachedTodayLogs.logs : [];

  const [foodLogs, setFoodLogs] = useState<FoodLog[]>(
    () => (initialDate && initialDate !== todayISO ? [] : initialTodayLogs)
  );
  const [todayFoodLogs, setTodayFoodLogs] = useState<FoodLog[]>(initialTodayLogs);
  const [ingredients, setIngredients] = useState<Ingredient[]>(
    () => cachedCatalog?.ingredients ?? []
  );
  const [recipes, setRecipes] = useState<Recipe[]>(() => cachedCatalog?.recipes ?? []);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>(
    () => cachedCatalog?.recipeIngredients ?? []
  );

  const [loading, setLoading] = useState<boolean>(!cachedCatalog);
  const [logsLoading, setLogsLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const logsByDateRef = useRef<Map<string, FoodLog[]>>(
    new Map(initialTodayLogs.length > 0 ? [[todayISO, initialTodayLogs]] : [])
  );
  const selectedDateRef = useRef(selectedDate);
  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  const catalogRef = useRef<NutritionCatalogCache>({
    ingredients,
    recipes,
    recipeIngredients,
  });
  useEffect(() => {
    catalogRef.current = { ingredients, recipes, recipeIngredients };
  }, [ingredients, recipes, recipeIngredients]);

  const persistCatalog = useCallback((patch: Partial<NutritionCatalogCache>) => {
    const next: NutritionCatalogCache = { ...catalogRef.current, ...patch };
    catalogRef.current = next;
    writeCache(CATALOG_CACHE_KEY, next);
  }, []);

  const syncLogsCache = useCallback((dateStr: string, logs: FoodLog[]) => {
    logsByDateRef.current.set(dateStr, logs);
    const currentToday = getTodayISO();
    if (dateStr === currentToday) {
      setTodayFoodLogs(logs);
      writeCache(TODAY_LOGS_CACHE_KEY, { date: currentToday, logs });
    }
    if (dateStr === selectedDateRef.current) {
      setFoodLogs(logs);
    }
  }, []);

  const fetchCatalog = useCallback(async () => {
    const data = await apiRequest<NutritionCatalogCache>('/api/nutrition/catalog');

    const nextIngredients = data.ingredients ?? [];
    const nextRecipes = data.recipes ?? [];
    const nextRI = data.recipeIngredients ?? [];

    setIngredients(nextIngredients);
    setRecipes(nextRecipes);
    setRecipeIngredients(nextRI);
    persistCatalog({
      ingredients: nextIngredients,
      recipes: nextRecipes,
      recipeIngredients: nextRI,
    });
  }, [persistCatalog]);

  const fetchLogsForDate = useCallback(
    async (dateStr: string, showSpinner = false) => {
      const memCached = logsByDateRef.current.get(dateStr);
      if (memCached && dateStr === selectedDateRef.current) {
        setFoodLogs(memCached);
      } else if (showSpinner) {
        setLogsLoading(true);
      }

      try {
        const data = await apiRequest<FoodLog[]>(
          `/api/food-logs?date=${encodeURIComponent(dateStr)}`
        );
        syncLogsCache(dateStr, data ?? []);
      } finally {
        setLogsLoading(false);
      }
    },
    [syncLogsCache]
  );

  // Initial load: catalog + initial date logs (only once)
  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setError(null);
      try {
        await Promise.all([
          fetchCatalog(),
          fetchLogsForDate(selectedDateRef.current, false),
        ]);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Error al cargar datos de nutrición'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [fetchCatalog, fetchLogsForDate]);

  // Date switch: fetch ONLY food_logs for the newly selected date
  const isFirstDateEffectRef = useRef(true);
  useEffect(() => {
    if (isFirstDateEffectRef.current) {
      isFirstDateEffectRef.current = false;
      return;
    }
    setError(null);
    void fetchLogsForDate(selectedDate, true).catch((err) => {
      setError(
        err instanceof Error ? err.message : 'Error al cargar el registro del día'
      );
    });
  }, [selectedDate, fetchLogsForDate]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      await Promise.all([
        fetchCatalog(),
        fetchLogsForDate(selectedDateRef.current, false),
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar datos de nutrición'
      );
    }
  }, [fetchCatalog, fetchLogsForDate]);

  const goToPrevDay = useCallback(() => {
    setSelectedDate((prev) => shiftDateISO(prev, -1));
  }, []);

  const goToNextDay = useCallback(() => {
    setSelectedDate((prev) => shiftDateISO(prev, 1));
  }, []);

  const dailyTotals = useMemo<DailyMacroTotals>(
    () => computeTotalsFromLogs(foodLogs),
    [foodLogs]
  );

  const todayTotals = useMemo<DailyMacroTotals>(
    () => computeTotalsFromLogs(todayFoodLogs),
    [todayFoodLogs]
  );

  /** Recalculate stored totals on affected recipes whenever an ingredient changes or is removed */
  const syncAffectedRecipeTotals = useCallback(
    async (
      affectedRecipeIds: Set<string>,
      nextIngredients: Ingredient[],
      nextRecipeIngredients: RecipeIngredient[]
    ) => {
      if (affectedRecipeIds.size === 0) return;
      const ingMap = new Map(nextIngredients.map((i) => [i.id, i]));
      const updatedRecipes = [...catalogRef.current.recipes];
      const updatesToPersist: Array<{ id: string; patch: Partial<Recipe> }> = [];

      for (let idx = 0; idx < updatedRecipes.length; idx++) {
        const rec = updatedRecipes[idx];
        if (!affectedRecipeIds.has(rec.id)) continue;

        const items = nextRecipeIngredients.filter((ri) => ri.recipe_id === rec.id);
        let cal = 0;
        let pro = 0;
        let carb = 0;
        let fat = 0;
        for (const item of items) {
          const ing = ingMap.get(item.ingredient_id);
          if (!ing) continue;
          const q = Number(item.quantity) || 0;
          cal += Number(ing.calories) * q;
          pro += Number(ing.protein) * q;
          carb += Number(ing.carbs) * q;
          fat += Number(ing.fat) * q;
        }

        const patch = {
          total_calories: Math.round(cal),
          total_protein: roundOne(pro),
          total_carbs: roundOne(carb),
          total_fat: roundOne(fat),
        };
        updatedRecipes[idx] = { ...rec, ...patch };
        updatesToPersist.push({ id: rec.id, patch });
      }

      setRecipes(updatedRecipes);
      persistCatalog({ recipes: updatedRecipes });

      await Promise.all(
        updatesToPersist.map(({ id, patch }) =>
          apiRequest<Recipe>(`/api/recipes/${encodeURIComponent(id)}/totals`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
          })
        )
      );
    },
    [persistCatalog]
  );

  const insertFoodLog = useCallback(
    async (
      payload: Omit<FoodLog, 'id' | 'logged_at'>
    ): Promise<FoodLog> => {
      setSaving(true);
      setError(null);
      try {
        const created = await apiRequest<FoodLog>('/api/food-logs', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        const existingForDate = logsByDateRef.current.get(created.log_date) ?? [];
        syncLogsCache(created.log_date, [...existingForDate, created]);
        return created;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Error al registrar comida';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [syncLogsCache]
  );

  const logIngredient = useCallback(
    async (
      ingredient: Ingredient,
      mealType: MealType,
      quantity: number,
      date?: string
    ): Promise<FoodLog> => {
      const factor = Math.max(0.1, quantity);
      return insertFoodLog({
        log_date: date ?? selectedDate,
        meal_type: mealType,
        entry_type: 'ingredient',
        ingredient_id: ingredient.id,
        recipe_id: null,
        name: ingredient.name,
        quantity: roundOne(factor),
        calories: Math.round(Number(ingredient.calories) * factor),
        protein: roundOne(Number(ingredient.protein) * factor),
        fat: roundOne(Number(ingredient.fat) * factor),
        carbs: roundOne(Number(ingredient.carbs) * factor),
        image_url: ingredient.image_url,
      });
    },
    [insertFoodLog, selectedDate]
  );

  const logRecipe = useCallback(
    async (
      recipe: Recipe,
      mealType: MealType,
      servingsCount: number,
      date?: string
    ): Promise<FoodLog> => {
      const baseServings = Math.max(1, Number(recipe.servings) || 1);
      const count = Math.max(0.25, servingsCount);
      const factor = count / baseServings;
      return insertFoodLog({
        log_date: date ?? selectedDate,
        meal_type: mealType,
        entry_type: 'recipe',
        ingredient_id: null,
        recipe_id: recipe.id,
        name: recipe.name,
        quantity: roundOne(count),
        calories: Math.round(Number(recipe.total_calories) * factor),
        protein: roundOne(Number(recipe.total_protein) * factor),
        fat: roundOne(Number(recipe.total_fat) * factor),
        carbs: roundOne(Number(recipe.total_carbs) * factor),
        image_url: recipe.image_url,
      });
    },
    [insertFoodLog, selectedDate]
  );

  const logQuickEntry = useCallback(
    async (input: QuickFoodInput): Promise<FoodLog> => {
      return insertFoodLog({
        log_date: input.date ?? selectedDate,
        meal_type: input.mealType,
        entry_type: 'quick',
        ingredient_id: null,
        recipe_id: null,
        name: input.name.trim(),
        quantity: 1,
        calories: Math.round(input.calories),
        protein: roundOne(input.protein),
        fat: roundOne(input.fat),
        carbs: roundOne(input.carbs),
        image_url: null,
      });
    },
    [insertFoodLog, selectedDate]
  );

  const deleteFoodLog = useCallback(async (id: string): Promise<void> => {
    const targetDate = selectedDateRef.current;
    const prevLogs = logsByDateRef.current.get(targetDate) ?? foodLogs;
    const nextLogs = prevLogs.filter((row) => row.id !== id);
    syncLogsCache(targetDate, nextLogs);
    setError(null);

    try {
      await apiRequest<void>(`/api/food-logs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch (err) {
      syncLogsCache(targetDate, prevLogs);
      const msg =
        err instanceof Error ? err.message : 'Error al eliminar registro';
      setError(msg);
      throw err;
    }
  }, [foodLogs, syncLogsCache]);

  const createIngredient = useCallback(
    async (input: IngredientInput): Promise<Ingredient> => {
      setSaving(true);
      setError(null);
      try {
        const created = await apiRequest<Ingredient>('/api/ingredients', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const next = [...catalogRef.current.ingredients, created].sort((a, b) =>
          a.name.localeCompare(b.name, 'es')
        );
        setIngredients(next);
        persistCatalog({ ingredients: next });
        return created;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Error al guardar ingrediente';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [persistCatalog]
  );

  const updateIngredient = useCallback(
    async (
      id: string,
      input: IngredientInput,
      previousImageKey?: string | null
    ): Promise<Ingredient> => {
      setSaving(true);
      setError(null);
      try {
        const updated = await apiRequest<Ingredient>(
          `/api/ingredients/${encodeURIComponent(id)}`,
          {
            method: 'PUT',
            body: JSON.stringify(input),
          }
        );
        const nextIngredients = catalogRef.current.ingredients
          .map((item) => (item.id === id ? updated : item))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));

        setIngredients(nextIngredients);
        persistCatalog({ ingredients: nextIngredients });

        const affectedRecipeIds = new Set(
          catalogRef.current.recipeIngredients
            .filter((ri) => ri.ingredient_id === id)
            .map((ri) => ri.recipe_id)
        );
        void syncAffectedRecipeTotals(
          affectedRecipeIds,
          nextIngredients,
          catalogRef.current.recipeIngredients
        );

        if (previousImageKey && previousImageKey !== input.image_key) {
          void deleteMedia(previousImageKey).catch(() => {});
        }

        return updated;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Error al actualizar ingrediente';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [persistCatalog, syncAffectedRecipeTotals]
  );

  const deleteIngredient = useCallback(
    async (ingredient: Ingredient): Promise<void> => {
      setSaving(true);
      setError(null);
      try {
        await apiRequest<void>(
          `/api/ingredients/${encodeURIComponent(ingredient.id)}`,
          { method: 'DELETE' }
        );

        const affectedRecipeIds = new Set(
          catalogRef.current.recipeIngredients
            .filter((ri) => ri.ingredient_id === ingredient.id)
            .map((ri) => ri.recipe_id)
        );

        const nextIngredients = catalogRef.current.ingredients.filter(
          (item) => item.id !== ingredient.id
        );
        const nextRI = catalogRef.current.recipeIngredients.filter(
          (ri) => ri.ingredient_id !== ingredient.id
        );

        setIngredients(nextIngredients);
        setRecipeIngredients(nextRI);
        persistCatalog({ ingredients: nextIngredients, recipeIngredients: nextRI });

        void syncAffectedRecipeTotals(affectedRecipeIds, nextIngredients, nextRI);

        if (ingredient.image_key) {
          void deleteMedia(ingredient.image_key).catch(() => {});
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Error al eliminar ingrediente';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [persistCatalog, syncAffectedRecipeTotals]
  );

  const createRecipe = useCallback(
    async (
      input: RecipeInput,
      items: RecipeIngredientDraft[]
    ): Promise<Recipe> => {
      setSaving(true);
      setError(null);
      try {
        const { recipe: created, items: insertedItems } = await apiRequest<{
          recipe: Recipe;
          items: RecipeIngredient[];
        }>('/api/recipes', {
          method: 'POST',
          body: JSON.stringify({ recipe: input, items }),
        });

        const nextRecipes = [...catalogRef.current.recipes, created].sort((a, b) =>
          a.name.localeCompare(b.name, 'es')
        );
        const nextRI =
          insertedItems.length > 0
            ? [...catalogRef.current.recipeIngredients, ...insertedItems]
            : catalogRef.current.recipeIngredients;

        setRecipes(nextRecipes);
        setRecipeIngredients(nextRI);
        persistCatalog({ recipes: nextRecipes, recipeIngredients: nextRI });

        return created;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Error al crear receta';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [persistCatalog]
  );

  const updateRecipe = useCallback(
    async (
      id: string,
      input: RecipeInput,
      items: RecipeIngredientDraft[],
      previousImageKey?: string | null
    ): Promise<Recipe> => {
      setSaving(true);
      setError(null);
      try {
        const { recipe: updated, items: insertedItems } = await apiRequest<{
          recipe: Recipe;
          items: RecipeIngredient[];
        }>(`/api/recipes/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify({ recipe: input, items }),
        });

        const nextRecipes = catalogRef.current.recipes
          .map((r) => (r.id === id ? updated : r))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));
        const nextRI = [
          ...catalogRef.current.recipeIngredients.filter((ri) => ri.recipe_id !== id),
          ...insertedItems,
        ];

        setRecipes(nextRecipes);
        setRecipeIngredients(nextRI);
        persistCatalog({ recipes: nextRecipes, recipeIngredients: nextRI });

        if (previousImageKey && previousImageKey !== input.image_key) {
          void deleteMedia(previousImageKey).catch(() => {});
        }

        return updated;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Error al actualizar receta';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [persistCatalog]
  );

  const deleteRecipe = useCallback(async (recipe: Recipe): Promise<void> => {
    setSaving(true);
    setError(null);
    try {
      await apiRequest<void>(`/api/recipes/${encodeURIComponent(recipe.id)}`, {
        method: 'DELETE',
      });

      const nextRecipes = catalogRef.current.recipes.filter((r) => r.id !== recipe.id);
      const nextRI = catalogRef.current.recipeIngredients.filter(
        (ri) => ri.recipe_id !== recipe.id
      );
      setRecipes(nextRecipes);
      setRecipeIngredients(nextRI);
      persistCatalog({ recipes: nextRecipes, recipeIngredients: nextRI });

      if (recipe.image_key) {
        void deleteMedia(recipe.image_key).catch(() => {});
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al eliminar receta';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  }, [persistCatalog]);

  return {
    selectedDate,
    setSelectedDate,
    goToPrevDay,
    goToNextDay,
    foodLogs,
    todayFoodLogs,
    ingredients,
    recipes,
    recipeIngredients,
    dailyTotals,
    todayTotals,
    loading,
    logsLoading,
    saving,
    error,
    refresh,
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
  };
}
