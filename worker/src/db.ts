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

export function sanitizeExercises(raw: unknown): ExerciseItem[] {
  if (!Array.isArray(raw)) return [];
  const result: ExerciseItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const name = toNullableString(item.name);
    if (!name) continue;

    const id = toNullableString(item.id) ?? crypto.randomUUID();
    const sets = Math.max(1, Math.round(toFiniteNumber(item.sets, 1)));
    const reps = typeof item.reps === 'string' ? item.reps.trim() : '';
    const duration_seconds =
      item.duration_seconds !== undefined &&
      item.duration_seconds !== null &&
      item.duration_seconds !== ''
        ? (() => {
            const parsedDuration = Math.round(
              toFiniteNumber(item.duration_seconds, 0)
            );
            return parsedDuration > 0 ? parsedDuration : null;
          })()
        : null;
    const rest_seconds = Math.max(0, Math.round(toFiniteNumber(item.rest_seconds, 15)));
    const video_url = toNullableString(item.video_url);
    const weight =
      item.weight !== undefined && item.weight !== null && item.weight !== ''
        ? toFiniteNumber(item.weight, 0)
        : null;
    const notes = toNullableString(item.notes);

    result.push({
      id,
      name,
      sets,
      reps,
      weight,
      duration_seconds,
      rest_seconds,
      video_url,
      notes,
    });
  }

  return result;
}

export function sanitizeCompletedExercises(raw: unknown): CompletedExerciseItem[] {
  if (!Array.isArray(raw)) return [];
  const result: CompletedExerciseItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const name = toNullableString(item.name);
    if (!name) continue;

    const sets = Math.max(1, Math.round(toFiniteNumber(item.sets, 1)));
    const sets_completed = Math.max(
      0,
      Math.round(toFiniteNumber(item.sets_completed, sets))
    );
    const reps = typeof item.reps === 'string' ? item.reps.trim() : '';
    const weight =
      item.weight !== undefined && item.weight !== null && item.weight !== ''
        ? toFiniteNumber(item.weight, 0)
        : null;
    const completed = Boolean(item.completed);

    result.push({
      name,
      sets,
      sets_completed,
      reps,
      weight,
      completed,
    });
  }

  return result;
}
