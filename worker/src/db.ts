import type {
  CompletedExerciseItem,
  ExerciseItem,
  Routine,
  RoutineRow,
  UserSettings,
  WeeklyPlan,
  WeeklyPlanRow,
  WorkoutLog,
  WorkoutLogRow,
} from './types.ts';

export const DEFAULT_SETTINGS_ID = 'default-settings';

export function nowISO(): string {
  return new Date().toISOString();
}

export function parseJsonArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function mapRoutine(row: RoutineRow): Routine {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    estimated_minutes: row.estimated_minutes,
    video_url: row.video_url,
    exercises: parseJsonArray<ExerciseItem>(row.exercises),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function mapWeeklyPlan(row: WeeklyPlanRow): WeeklyPlan {
  return {
    id: row.id,
    day_of_week: row.day_of_week,
    routine_id: row.routine_id,
    is_rest_day: row.is_rest_day === 1,
    notes: row.notes,
  };
}

export function mapWorkoutLog(row: WorkoutLogRow): WorkoutLog {
  return {
    id: row.id,
    log_date: row.log_date,
    routine_id: row.routine_id,
    routine_name: row.routine_name,
    duration_minutes: row.duration_minutes,
    exercises_completed: parseJsonArray<CompletedExerciseItem>(
      row.exercises_completed
    ),
    notes: row.notes,
    completed_at: row.completed_at,
  };
}

export async function getOrCreateSettings(
  db: D1Database
): Promise<UserSettings> {
  const existing = await db
    .prepare('SELECT * FROM user_settings LIMIT 1')
    .first<UserSettings>();

  if (existing) return existing;

  const updatedAt = nowISO();
  await db
    .prepare(
      `INSERT OR IGNORE INTO user_settings (
        id,
        daily_calories_goal,
        daily_protein_goal,
        daily_carbs_goal,
        daily_fat_goal,
        weekly_workout_goal,
        updated_at
      ) VALUES (?, 2200, 150, 220, 70, 4, ?)`
    )
    .bind(DEFAULT_SETTINGS_ID, updatedAt)
    .run();

  const created = await db
    .prepare('SELECT * FROM user_settings WHERE id = ?')
    .bind(DEFAULT_SETTINGS_ID)
    .first<UserSettings>();

  if (!created) {
    throw new Error('No se pudo inicializar user_settings.');
  }

  return created;
}

export function toNullableString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
