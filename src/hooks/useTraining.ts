import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readCache, writeCache } from '../lib/cache';
import { insforge } from '../lib/insforge';
import type { Routine, WeeklyPlan, WorkoutLog } from '../types/database';

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  totalWorkouts: number;
  completedToday: boolean;
}

export interface WeeklyCompliance {
  completedThisWeek: number;
  plannedThisWeek: number;
  goalThisWeek: number;
  percentage: number;
  weekStart: string;
  weekEnd: string;
}

export interface RoutineInput {
  name: string;
  estimated_minutes: number;
  video_url?: string | null;
}

export interface LogWorkoutInput {
  log_date: string;
  routine_id: string | null;
  routine_name: string;
  duration_minutes: number;
  notes?: string | null;
}

interface TrainingCachePayload {
  routines: Routine[];
  weeklyPlan: WeeklyPlan[];
  workoutLogs: WorkoutLog[];
}

const TRAINING_CACHE_KEY = 'training';

export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + delta);
  return toLocalDateString(d);
}

/** Returns 0 = Lunes .. 6 = Domingo */
export function getDayOfWeekIndex(dateStr: string): number {
  const jsDay = parseLocalDate(dateStr).getDay(); // 0 = Sun, 1 = Mon .. 6 = Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function getWeekBounds(dateStr: string): { weekStart: string; weekEnd: string } {
  const dow = getDayOfWeekIndex(dateStr);
  const weekStart = addDays(dateStr, -dow);
  const weekEnd = addDays(weekStart, 6);
  return { weekStart, weekEnd };
}

export function computeStreakStats(
  workoutLogs: WorkoutLog[],
  weeklyPlan: WeeklyPlan[],
  todayStr: string = toLocalDateString()
): StreakStats {
  const loggedDates = new Set(workoutLogs.map((log) => log.log_date));
  const restDays = new Set(
    weeklyPlan.filter((p) => p.is_rest_day).map((p) => p.day_of_week)
  );
  const isRestDay = (dateStr: string) => restDays.has(getDayOfWeekIndex(dateStr));

  const completedToday = loggedDates.has(todayStr);

  let currentStreak = 0;
  let cursor = completedToday ? todayStr : addDays(todayStr, -1);

  for (let i = 0; i < 365; i++) {
    if (loggedDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else if (isRestDay(cursor)) {
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  let bestStreak = currentStreak;
  if (loggedDates.size > 0) {
    const sortedDates = Array.from(loggedDates).sort();
    const earliest = sortedDates[0];
    let running = 0;
    let scan = earliest;

    for (let i = 0; i < 1825 && scan <= todayStr; i++) {
      if (loggedDates.has(scan)) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else if (!isRestDay(scan)) {
        running = 0;
      }
      scan = addDays(scan, 1);
    }
  }

  return {
    currentStreak,
    bestStreak,
    totalWorkouts: workoutLogs.length,
    completedToday,
  };
}

export function computeWeeklyCompliance(
  workoutLogs: WorkoutLog[],
  weeklyPlan: WeeklyPlan[],
  goalThisWeek: number,
  todayStr: string = toLocalDateString()
): WeeklyCompliance {
  const { weekStart, weekEnd } = getWeekBounds(todayStr);
  const completedDays = new Set(
    workoutLogs
      .filter((log) => log.log_date >= weekStart && log.log_date <= weekEnd)
      .map((log) => log.log_date)
  );
  const completedThisWeek = completedDays.size;

  const plannedWithRoutine = weeklyPlan.filter(
    (d) => !d.is_rest_day && d.routine_id !== null
  ).length;
  const plannedNonRest = weeklyPlan.filter((d) => !d.is_rest_day).length;
  const plannedThisWeek =
    plannedWithRoutine > 0 ? plannedWithRoutine : plannedNonRest > 0 ? plannedNonRest : goalThisWeek;

  const target = plannedThisWeek > 0 ? plannedThisWeek : Math.max(goalThisWeek, 1);
  const percentage = Math.min(100, Math.round((completedThisWeek / target) * 100));

  return {
    completedThisWeek,
    plannedThisWeek,
    goalThisWeek,
    percentage,
    weekStart,
    weekEnd,
  };
}

export function useTraining(weeklyWorkoutGoal = 4) {
  const cached = readCache<TrainingCachePayload>(TRAINING_CACHE_KEY);
  const [routines, setRoutines] = useState<Routine[]>(() => cached?.routines ?? []);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlan[]>(() => cached?.weeklyPlan ?? []);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>(() => cached?.workoutLogs ?? []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef<TrainingCachePayload>({
    routines,
    weeklyPlan,
    workoutLogs,
  });
  useEffect(() => {
    stateRef.current = { routines, weeklyPlan, workoutLogs };
  }, [routines, weeklyPlan, workoutLogs]);

  const persist = useCallback((patch: Partial<TrainingCachePayload>) => {
    const next: TrainingCachePayload = {
      ...stateRef.current,
      ...patch,
    };
    stateRef.current = next;
    writeCache(TRAINING_CACHE_KEY, next);
  }, []);

  const fetchAll = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const oneYearAgo = addDays(toLocalDateString(), -365);
      const [routinesRes, planRes, logsRes] = await Promise.all([
        insforge.database
          .from('routines')
          .select('id,name,description,category,estimated_minutes,video_url,exercises,created_at,updated_at')
          .order('created_at', { ascending: true }),
        insforge.database
          .from('weekly_plan')
          .select('id,day_of_week,routine_id,is_rest_day,notes')
          .order('day_of_week', { ascending: true }),
        insforge.database
          .from('workout_logs')
          .select('id,log_date,routine_id,routine_name,duration_minutes,exercises_completed,notes,completed_at')
          .gte('log_date', oneYearAgo)
          .order('log_date', { ascending: false })
          .order('completed_at', { ascending: false }),
      ]);

      if (routinesRes.error) throw routinesRes.error;
      if (planRes.error) throw planRes.error;
      if (logsRes.error) throw logsRes.error;

      const nextRoutines = (routinesRes.data as Routine[]) ?? [];
      const nextPlan = (planRes.data as WeeklyPlan[]) ?? [];
      const nextLogs = (logsRes.data as WorkoutLog[]) ?? [];

      setRoutines(nextRoutines);
      setWeeklyPlan(nextPlan);
      setWorkoutLogs(nextLogs);
      persist({ routines: nextRoutines, weeklyPlan: nextPlan, workoutLogs: nextLogs });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudieron cargar los datos de entrenamiento.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [persist]);

  useEffect(() => {
    void fetchAll(!cached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchAll]);

  const createRoutine = useCallback(async (input: RoutineInput): Promise<Routine> => {
    const payload = {
      name: input.name.trim(),
      description: null,
      category: null,
      estimated_minutes: Math.max(1, Math.round(input.estimated_minutes || 45)),
      video_url: input.video_url?.trim() || null,
      exercises: [],
    };

    const { data, error: insertError } = await insforge.database
      .from('routines')
      .insert([payload])
      .select()
      .single();

    if (insertError) throw insertError;
    const created = data as Routine;
    const next = [...stateRef.current.routines, created];
    setRoutines(next);
    persist({ routines: next });
    return created;
  }, [persist]);

  const updateRoutine = useCallback(
    async (id: string, input: Partial<RoutineInput>): Promise<Routine> => {
      const payload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (input.name !== undefined) payload.name = input.name.trim();
      if (input.estimated_minutes !== undefined)
        payload.estimated_minutes = Math.max(1, Math.round(input.estimated_minutes));
      if (input.video_url !== undefined)
        payload.video_url = input.video_url?.trim() || null;

      const { data, error: updateError } = await insforge.database
        .from('routines')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (updateError) throw updateError;
      const updated = data as Routine;
      const next = stateRef.current.routines.map((r) => (r.id === id ? updated : r));
      setRoutines(next);
      persist({ routines: next });
      return updated;
    },
    [persist]
  );

  const deleteRoutine = useCallback(async (id: string): Promise<void> => {
    const prevRoutines = stateRef.current.routines;
    const prevPlan = stateRef.current.weeklyPlan;
    const nextRoutines = prevRoutines.filter((r) => r.id !== id);
    const nextPlan = prevPlan.map((day) =>
      day.routine_id === id ? { ...day, routine_id: null } : day
    );

    setRoutines(nextRoutines);
    setWeeklyPlan(nextPlan);
    persist({ routines: nextRoutines, weeklyPlan: nextPlan });

    try {
      const { error: delError } = await insforge.database
        .from('routines')
        .delete()
        .eq('id', id);

      if (delError) throw delError;
    } catch (err) {
      setRoutines(prevRoutines);
      setWeeklyPlan(prevPlan);
      persist({ routines: prevRoutines, weeklyPlan: prevPlan });
      throw err;
    }
  }, [persist]);

  const updateWeeklyPlanDay = useCallback(
    async (
      dayOfWeek: number,
      patch: { routine_id: string | null; is_rest_day: boolean; notes?: string | null }
    ): Promise<WeeklyPlan> => {
      const payload = {
        routine_id: patch.is_rest_day ? null : patch.routine_id,
        is_rest_day: patch.is_rest_day,
        notes: patch.notes?.trim() || null,
      };

      const prevPlan = stateRef.current.weeklyPlan;
      const existing = prevPlan.find((d) => d.day_of_week === dayOfWeek);

      if (existing) {
        const optimistic: WeeklyPlan = { ...existing, ...payload };
        const nextOptimistic = prevPlan.map((d) =>
          d.day_of_week === dayOfWeek ? optimistic : d
        );
        setWeeklyPlan(nextOptimistic);
        persist({ weeklyPlan: nextOptimistic });

        try {
          const { data, error: updError } = await insforge.database
            .from('weekly_plan')
            .update(payload)
            .eq('day_of_week', dayOfWeek)
            .select()
            .single();

          if (updError) throw updError;
          const updated = data as WeeklyPlan;
          const next = stateRef.current.weeklyPlan.map((d) =>
            d.day_of_week === dayOfWeek ? updated : d
          );
          setWeeklyPlan(next);
          persist({ weeklyPlan: next });
          return updated;
        } catch (err) {
          setWeeklyPlan(prevPlan);
          persist({ weeklyPlan: prevPlan });
          throw err;
        }
      }

      const { data, error: insError } = await insforge.database
        .from('weekly_plan')
        .insert([{ day_of_week: dayOfWeek, ...payload }])
        .select()
        .single();

      if (insError) throw insError;
      const inserted = data as WeeklyPlan;
      const next = [...stateRef.current.weeklyPlan, inserted].sort(
        (a, b) => a.day_of_week - b.day_of_week
      );
      setWeeklyPlan(next);
      persist({ weeklyPlan: next });
      return inserted;
    },
    [persist]
  );

  const logWorkout = useCallback(async (input: LogWorkoutInput): Promise<WorkoutLog> => {
    const payload = {
      log_date: input.log_date,
      routine_id: input.routine_id,
      routine_name: input.routine_name.trim() || 'Entrenamiento libre',
      duration_minutes: Math.max(1, Math.round(input.duration_minutes || 30)),
      exercises_completed: [],
      notes: input.notes?.trim() || null,
    };

    const { data, error: insError } = await insforge.database
      .from('workout_logs')
      .insert([payload])
      .select()
      .single();

    if (insError) throw insError;
    const created = data as WorkoutLog;
    const next = [created, ...stateRef.current.workoutLogs].sort((a, b) =>
      b.log_date.localeCompare(a.log_date)
    );
    setWorkoutLogs(next);
    persist({ workoutLogs: next });
    return created;
  }, [persist]);

  const deleteWorkoutLog = useCallback(async (id: string): Promise<void> => {
    const prev = stateRef.current.workoutLogs;
    const next = prev.filter((l) => l.id !== id);
    setWorkoutLogs(next);
    persist({ workoutLogs: next });

    try {
      const { error: delError } = await insforge.database
        .from('workout_logs')
        .delete()
        .eq('id', id);

      if (delError) throw delError;
    } catch (err) {
      setWorkoutLogs(prev);
      persist({ workoutLogs: prev });
      throw err;
    }
  }, [persist]);

  const streakStats = useMemo(
    () => computeStreakStats(workoutLogs, weeklyPlan),
    [workoutLogs, weeklyPlan]
  );

  const weeklyCompliance = useMemo(
    () => computeWeeklyCompliance(workoutLogs, weeklyPlan, weeklyWorkoutGoal),
    [workoutLogs, weeklyPlan, weeklyWorkoutGoal]
  );

  return {
    routines,
    weeklyPlan,
    workoutLogs,
    streakStats,
    weeklyCompliance,
    loading,
    error,
    refresh: () => fetchAll(true),
    createRoutine,
    updateRoutine,
    deleteRoutine,
    updateWeeklyPlanDay,
    logWorkout,
    deleteWorkoutLog,
  };
}
