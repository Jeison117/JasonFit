export type MealType = 'desayuno' | 'almuerzo' | 'cena' | 'snack';

export type EntryType = 'ingredient' | 'recipe' | 'quick';

export interface ExerciseItem {
  id?: string;
  name: string;
  sets: number;
  reps: string;
  weight?: number | null;
  duration_seconds?: number | null;
  rest_seconds?: number | null;
  video_url?: string | null;
  notes?: string | null;
}

export interface CompletedExerciseItem {
  name: string;
  sets: number;
  sets_completed?: number;
  reps: string;
  weight?: number | null;
  completed: boolean;
}

export interface UserSettings {
  id: string;
  daily_calories_goal: number;
  daily_protein_goal: number;
  daily_carbs_goal: number;
  daily_fat_goal: number;
  weekly_workout_goal: number;
  updated_at: string;
}

export interface Routine {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  estimated_minutes: number;
  video_url: string | null;
  exercises: ExerciseItem[];
  created_at: string;
  updated_at: string;
}

export interface WeeklyPlan {
  id: string;
  day_of_week: number; // 0 = Lunes .. 6 = Domingo
  routine_id: string | null;
  is_rest_day: boolean;
  notes: string | null;
}

export interface WorkoutLog {
  id: string;
  log_date: string; // YYYY-MM-DD
  routine_id: string | null;
  routine_name: string;
  duration_minutes: number;
  exercises_completed: CompletedExerciseItem[];
  notes: string | null;
  completed_at: string;
}

export interface Ingredient {
  id: string;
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
  created_at: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string | null;
  servings: number;
  total_calories: number;
  total_protein: number;
  total_fat: number;
  total_carbs: number;
  image_url: string | null;
  image_key: string | null;
  created_at: string;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity: number;
}

export interface FoodLog {
  id: string;
  log_date: string; // YYYY-MM-DD
  meal_type: MealType;
  entry_type: EntryType;
  ingredient_id: string | null;
  recipe_id: string | null;
  name: string;
  quantity: number;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  image_url: string | null;
  logged_at: string;
}

export interface WorkersAiBinding {
  run(
    model: string,
    inputs: Record<string, unknown>,
    options?: { returnRawResponse?: boolean }
  ): Promise<unknown>;
}

export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  AI: WorkersAiBinding;
  ALLOWED_ORIGINS?: string;
  API_KEY: string;
}

export interface RoutineRow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  estimated_minutes: number;
  video_url: string | null;
  exercises: string;
  created_at: string;
  updated_at: string;
}

export interface WeeklyPlanRow {
  id: string;
  day_of_week: number;
  routine_id: string | null;
  is_rest_day: number;
  notes: string | null;
}

export interface WorkoutLogRow {
  id: string;
  log_date: string;
  routine_id: string | null;
  routine_name: string;
  duration_minutes: number;
  exercises_completed: string;
  notes: string | null;
  completed_at: string;
}

export interface RecipeInputItem {
  ingredient_id: string;
  quantity: number;
}

export interface RecipeInput {
  name: string;
  description?: string | null;
  servings?: number;
  total_calories?: number;
  total_protein?: number;
  total_fat?: number;
  total_carbs?: number;
  image_url?: string | null;
  image_key?: string | null;
}
