import { useCallback, useEffect, useMemo, useState } from 'react';
import { insforge } from '../lib/insforge';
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

export function useNutrition(initialDate?: string) {
  const [selectedDate, setSelectedDate] = useState<string>(
    () => initialDate ?? getTodayISO()
  );
  const [foodLogs, setFoodLogs] = useState<FoodLog[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    const [ingRes, recRes, recIngRes] = await Promise.all([
      insforge.database
        .from('ingredients')
        .select('*')
        .order('name', { ascending: true }),
      insforge.database
        .from('recipes')
        .select('*')
        .order('name', { ascending: true }),
      insforge.database.from('recipe_ingredients').select('*'),
    ]);

    if (ingRes.error) throw new Error(ingRes.error.message);
    if (recRes.error) throw new Error(recRes.error.message);
    if (recIngRes.error) throw new Error(recIngRes.error.message);

    setIngredients((ingRes.data ?? []) as Ingredient[]);
    setRecipes((recRes.data ?? []) as Recipe[]);
    setRecipeIngredients((recIngRes.data ?? []) as RecipeIngredient[]);
  }, []);

  const fetchLogsForDate = useCallback(async (dateStr: string) => {
    const { data, error: logsError } = await insforge.database
      .from('food_logs')
      .select('*')
      .eq('log_date', dateStr)
      .order('logged_at', { ascending: true });

    if (logsError) throw new Error(logsError.message);
    setFoodLogs((data ?? []) as FoodLog[]);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([fetchCatalog(), fetchLogsForDate(selectedDate)]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al cargar datos de nutrición'
      );
    } finally {
      setLoading(false);
    }
  }, [fetchCatalog, fetchLogsForDate, selectedDate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const goToPrevDay = useCallback(() => {
    setSelectedDate((prev) => shiftDateISO(prev, -1));
  }, []);

  const goToNextDay = useCallback(() => {
    setSelectedDate((prev) => shiftDateISO(prev, 1));
  }, []);

  const dailyTotals = useMemo<DailyMacroTotals>(() => {
    return foodLogs.reduce<DailyMacroTotals>(
      (acc, item) => ({
        calories: Math.round(acc.calories + Number(item.calories || 0)),
        protein: roundOne(acc.protein + Number(item.protein || 0)),
        carbs: roundOne(acc.carbs + Number(item.carbs || 0)),
        fat: roundOne(acc.fat + Number(item.fat || 0)),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [foodLogs]);

  const insertFoodLog = useCallback(
    async (
      payload: Omit<FoodLog, 'id' | 'logged_at'>
    ): Promise<FoodLog> => {
      setSaving(true);
      setError(null);
      try {
        const { data, error: insertError } = await insforge.database
          .from('food_logs')
          .insert([payload])
          .select();

        if (insertError || !data || data.length === 0) {
          throw new Error(
            insertError?.message ?? 'No se pudo registrar el alimento'
          );
        }

        const created = data[0] as FoodLog;
        if (created.log_date === selectedDate) {
          setFoodLogs((prev) => [...prev, created]);
        }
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
    [selectedDate]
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
    setSaving(true);
    setError(null);
    try {
      const { error: delError } = await insforge.database
        .from('food_logs')
        .delete()
        .eq('id', id);

      if (delError) throw new Error(delError.message);
      setFoodLogs((prev) => prev.filter((row) => row.id !== id));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al eliminar registro';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  const createIngredient = useCallback(
    async (input: IngredientInput): Promise<Ingredient> => {
      setSaving(true);
      setError(null);
      try {
        const { data, error: insertError } = await insforge.database
          .from('ingredients')
          .insert([input])
          .select();

        if (insertError || !data || data.length === 0) {
          throw new Error(
            insertError?.message ?? 'No se pudo crear el ingrediente'
          );
        }

        const created = data[0] as Ingredient;
        setIngredients((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'es'))
        );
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
    []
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
        const { data, error: updError } = await insforge.database
          .from('ingredients')
          .update(input)
          .eq('id', id)
          .select();

        if (updError || !data || data.length === 0) {
          throw new Error(
            updError?.message ?? 'No se pudo actualizar el ingrediente'
          );
        }

        const updated = data[0] as Ingredient;
        setIngredients((prev) =>
          prev
            .map((item) => (item.id === id ? updated : item))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
        );

        if (previousImageKey && previousImageKey !== input.image_key) {
          try {
            await deleteMedia(previousImageKey);
          } catch (storageErr) {
            console.warn('No se pudo eliminar imagen anterior:', storageErr);
          }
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
    []
  );

  const deleteIngredient = useCallback(
    async (ingredient: Ingredient): Promise<void> => {
      setSaving(true);
      setError(null);
      try {
        const { error: delError } = await insforge.database
          .from('ingredients')
          .delete()
          .eq('id', ingredient.id);

        if (delError) throw new Error(delError.message);

        setIngredients((prev) =>
          prev.filter((item) => item.id !== ingredient.id)
        );
        setRecipeIngredients((prev) =>
          prev.filter((ri) => ri.ingredient_id !== ingredient.id)
        );

        if (ingredient.image_key) {
          try {
            await deleteMedia(ingredient.image_key);
          } catch (storageErr) {
            console.warn('No se pudo eliminar imagen:', storageErr);
          }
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
    []
  );

  const createRecipe = useCallback(
    async (
      input: RecipeInput,
      items: RecipeIngredientDraft[]
    ): Promise<Recipe> => {
      setSaving(true);
      setError(null);
      try {
        const { data, error: insertError } = await insforge.database
          .from('recipes')
          .insert([input])
          .select();

        if (insertError || !data || data.length === 0) {
          throw new Error(
            insertError?.message ?? 'No se pudo crear la receta'
          );
        }

        const created = data[0] as Recipe;
        let insertedItems: RecipeIngredient[] = [];

        if (items.length > 0) {
          const rows = items.map((item) => ({
            recipe_id: created.id,
            ingredient_id: item.ingredient_id,
            quantity: item.quantity,
          }));
          const { data: riData, error: riError } = await insforge.database
            .from('recipe_ingredients')
            .insert(rows)
            .select();

          if (riError) throw new Error(riError.message);
          insertedItems = (riData ?? []) as RecipeIngredient[];
        }

        setRecipes((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'es'))
        );
        if (insertedItems.length > 0) {
          setRecipeIngredients((prev) => [...prev, ...insertedItems]);
        }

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
    []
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
        const { data, error: updError } = await insforge.database
          .from('recipes')
          .update(input)
          .eq('id', id)
          .select();

        if (updError || !data || data.length === 0) {
          throw new Error(
            updError?.message ?? 'No se pudo actualizar la receta'
          );
        }

        const updated = data[0] as Recipe;

        const { error: delRiError } = await insforge.database
          .from('recipe_ingredients')
          .delete()
          .eq('recipe_id', id);

        if (delRiError) throw new Error(delRiError.message);

        let insertedItems: RecipeIngredient[] = [];
        if (items.length > 0) {
          const rows = items.map((item) => ({
            recipe_id: id,
            ingredient_id: item.ingredient_id,
            quantity: item.quantity,
          }));
          const { data: riData, error: insRiError } = await insforge.database
            .from('recipe_ingredients')
            .insert(rows)
            .select();

          if (insRiError) throw new Error(insRiError.message);
          insertedItems = (riData ?? []) as RecipeIngredient[];
        }

        setRecipes((prev) =>
          prev
            .map((r) => (r.id === id ? updated : r))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
        );
        setRecipeIngredients((prev) => [
          ...prev.filter((ri) => ri.recipe_id !== id),
          ...insertedItems,
        ]);

        if (previousImageKey && previousImageKey !== input.image_key) {
          try {
            await deleteMedia(previousImageKey);
          } catch (storageErr) {
            console.warn('No se pudo eliminar imagen anterior:', storageErr);
          }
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
    []
  );

  const deleteRecipe = useCallback(async (recipe: Recipe): Promise<void> => {
    setSaving(true);
    setError(null);
    try {
      const { error: delRiError } = await insforge.database
        .from('recipe_ingredients')
        .delete()
        .eq('recipe_id', recipe.id);

      if (delRiError) throw new Error(delRiError.message);

      const { error: delError } = await insforge.database
        .from('recipes')
        .delete()
        .eq('id', recipe.id);

      if (delError) throw new Error(delError.message);

      setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
      setRecipeIngredients((prev) =>
        prev.filter((ri) => ri.recipe_id !== recipe.id)
      );

      if (recipe.image_key) {
        try {
          await deleteMedia(recipe.image_key);
        } catch (storageErr) {
          console.warn('No se pudo eliminar imagen:', storageErr);
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al eliminar receta';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  return {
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
