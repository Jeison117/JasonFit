import type { ExerciseItem, Routine } from '../../types/database';

export const ACTIVE_WORKOUT_KEY = 'jasonfit:v2:activeWorkout';
export const PREP_DURATION_SECONDS = 5;

export type WorkoutPhase = 'prep' | 'exercise' | 'rest';

export interface ActiveWorkoutSession {
  routineId: string;
  routineName: string;
  exercises: ExerciseItem[];
  startedAt: number;
  exerciseIndex: number;
  setIndex: number;
  phase: WorkoutPhase;
  phaseEndsAt: number | null;
  phaseDurationSeconds: number;
  pausedRemainingMs: number | null;
}

export function clearActiveWorkoutSession(): void {
  try {
    window.localStorage.removeItem(ACTIVE_WORKOUT_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function saveActiveWorkoutSession(session: ActiveWorkoutSession): void {
  try {
    window.localStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadActiveWorkoutSession(): ActiveWorkoutSession | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_WORKOUT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      clearActiveWorkoutSession();
      return null;
    }

    const candidate = parsed as Partial<ActiveWorkoutSession>;
    const validExercises =
      Array.isArray(candidate.exercises) && candidate.exercises.length > 0;
    const validName =
      typeof candidate.routineName === 'string' &&
      candidate.routineName.trim().length > 0;
    const validStartedAt =
      typeof candidate.startedAt === 'number' &&
      Number.isFinite(candidate.startedAt);
    const validExerciseIndex =
      typeof candidate.exerciseIndex === 'number' &&
      Number.isInteger(candidate.exerciseIndex) &&
      validExercises &&
      candidate.exerciseIndex >= 0 &&
      candidate.exerciseIndex < (candidate.exercises?.length ?? 0);

    if (!validName || !validExercises || !validStartedAt || !validExerciseIndex) {
      clearActiveWorkoutSession();
      return null;
    }

    const phase: WorkoutPhase =
      candidate.phase === 'prep' ||
      candidate.phase === 'exercise' ||
      candidate.phase === 'rest'
        ? candidate.phase
        : 'exercise';
    const setIndex =
      typeof candidate.setIndex === 'number' &&
      Number.isInteger(candidate.setIndex) &&
      candidate.setIndex >= 0
        ? candidate.setIndex
        : 0;

    const rawPhaseEndsAt =
      candidate.phaseEndsAt !== undefined
        ? candidate.phaseEndsAt
        : (candidate as { restEndsAt?: unknown }).restEndsAt;
    const phaseEndsAt =
      typeof rawPhaseEndsAt === 'number' && Number.isFinite(rawPhaseEndsAt)
        ? rawPhaseEndsAt
        : null;

    const rawPhaseDuration =
      candidate.phaseDurationSeconds !== undefined
        ? candidate.phaseDurationSeconds
        : (candidate as { restDurationSeconds?: unknown }).restDurationSeconds;
    const phaseDurationSeconds =
      typeof rawPhaseDuration === 'number' &&
      Number.isFinite(rawPhaseDuration) &&
      rawPhaseDuration >= 0
        ? rawPhaseDuration
        : 0;

    const pausedRemainingMs =
      typeof candidate.pausedRemainingMs === 'number' &&
      Number.isFinite(candidate.pausedRemainingMs) &&
      candidate.pausedRemainingMs > 0
        ? candidate.pausedRemainingMs
        : null;

    return {
      routineId:
        typeof candidate.routineId === 'string' ? candidate.routineId : '',
      routineName: candidate.routineName!.trim(),
      exercises: candidate.exercises!,
      startedAt: candidate.startedAt!,
      exerciseIndex: candidate.exerciseIndex!,
      setIndex,
      phase,
      phaseEndsAt,
      phaseDurationSeconds,
      pausedRemainingMs,
    };
  } catch {
    clearActiveWorkoutSession();
    return null;
  }
}

export function createActiveWorkoutSession(
  routine: Routine
): ActiveWorkoutSession {
  return {
    routineId: routine.id,
    routineName: routine.name,
    exercises: routine.exercises,
    startedAt: Date.now(),
    exerciseIndex: 0,
    setIndex: 0,
    phase: 'prep',
    phaseEndsAt: Date.now() + PREP_DURATION_SECONDS * 1000,
    phaseDurationSeconds: PREP_DURATION_SECONDS,
    pausedRemainingMs: null,
  };
}
