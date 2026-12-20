import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Button, ProgressBar } from '../../components/ui';
import {
  toLocalDateString,
  type LogWorkoutInput,
} from '../../hooks/useTraining';
import type {
  CompletedExerciseItem,
  ExerciseItem,
  Routine,
} from '../../types/database';

const ACTIVE_WORKOUT_KEY = 'jasonfit:v2:activeWorkout';

export interface ActiveWorkoutSession {
  routineId: string;
  routineName: string;
  exercises: ExerciseItem[];
  startedAt: number;
  exerciseIndex: number;
  setIndex: number;
  phase: 'exercise' | 'rest';
  restEndsAt: number | null;
  restDurationSeconds: number;
}

export interface GuidedWorkoutModalProps {
  session: ActiveWorkoutSession | null;
  onUpdateSession: (next: ActiveWorkoutSession) => void;
  onDiscardSession: () => void;
  onFinishWorkout: (input: LogWorkoutInput) => Promise<void>;
  onCloseCompleted: () => void;
}

interface WorkoutSummary {
  routineName: string;
  durationMinutes: number;
  exerciseCount: number;
  totalSets: number;
  payload: LogWorkoutInput;
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// oxlint-disable-next-line react/only-export-components
export function clearActiveWorkoutSession(): void {
  try {
    window.localStorage.removeItem(ACTIVE_WORKOUT_KEY);
  } catch {
    // Ignore storage access errors
  }
}

// oxlint-disable-next-line react/only-export-components
export function saveActiveWorkoutSession(session: ActiveWorkoutSession): void {
  try {
    window.localStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

// oxlint-disable-next-line react/only-export-components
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

    const phase = candidate.phase === 'rest' ? 'rest' : 'exercise';
    const setIndex =
      typeof candidate.setIndex === 'number' &&
      Number.isInteger(candidate.setIndex) &&
      candidate.setIndex >= 0
        ? candidate.setIndex
        : 0;
    const restEndsAt =
      typeof candidate.restEndsAt === 'number' &&
      Number.isFinite(candidate.restEndsAt)
        ? candidate.restEndsAt
        : null;
    const restDurationSeconds =
      typeof candidate.restDurationSeconds === 'number' &&
      Number.isFinite(candidate.restDurationSeconds) &&
      candidate.restDurationSeconds >= 0
        ? candidate.restDurationSeconds
        : 0;

    return {
      routineId:
        typeof candidate.routineId === 'string' ? candidate.routineId : '',
      routineName: candidate.routineName!.trim(),
      exercises: candidate.exercises!,
      startedAt: candidate.startedAt!,
      exerciseIndex: candidate.exerciseIndex!,
      setIndex,
      phase,
      restEndsAt,
      restDurationSeconds,
    };
  } catch {
    clearActiveWorkoutSession();
    return null;
  }
}

// oxlint-disable-next-line react/only-export-components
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
    phase: 'exercise',
    restEndsAt: null,
    restDurationSeconds: 0,
  };
}

export function GuidedWorkoutModal({
  session,
  onUpdateSession,
  onDiscardSession,
  onFinishWorkout,
  onCloseCompleted,
}: GuidedWorkoutModalProps) {
  const [muted, setMuted] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>(
    'saving'
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const restEndFiredForRef = useRef<number | null>(null);

  const unlockAudio = useCallback(() => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
    } catch {
      // Ignore audio initialization failures
    }
  }, []);

  const playRestEndBeep = useCallback(() => {
    if (!muted) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioCtx();
          }
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') {
            void ctx.resume();
          }

          const startAt = ctx.currentTime;
          [0, 0.16].forEach((offset) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, startAt + offset);

            gain.gain.setValueAtTime(0.001, startAt + offset);
            gain.gain.exponentialRampToValueAtTime(0.18, startAt + offset + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + offset + 0.12);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(startAt + offset);
            osc.stop(startAt + offset + 0.125);
          });
        }
      } catch {
        // Ignore audio playback errors
      }
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(120);
      }
    } catch {
      // Ignore vibration errors
    }
  }, [muted]);

  useEffect(() => {
    if (!session || summary) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);

      if (
        session.phase === 'rest' &&
        session.restEndsAt !== null &&
        current >= session.restEndsAt
      ) {
        if (restEndFiredForRef.current !== session.restEndsAt) {
          restEndFiredForRef.current = session.restEndsAt;
          playRestEndBeep();
          onUpdateSession({
            ...session,
            phase: 'exercise',
            restEndsAt: null,
            restDurationSeconds: 0,
          });
        }
      }
    }, 250);

    return () => {
      window.clearInterval(timer);
    };
  }, [session, summary, onUpdateSession, playRestEndBeep]);

  const totalSetsInRoutine = useMemo(() => {
    if (!session) return 0;
    return session.exercises.reduce(
      (sum, ex) => sum + Math.max(1, ex.sets || 1),
      0
    );
  }, [session]);

  const completedSetsCount = useMemo(() => {
    if (!session) return 0;
    let count = 0;
    for (let i = 0; i < session.exerciseIndex; i += 1) {
      count += Math.max(1, session.exercises[i]?.sets || 1);
    }
    return count + session.setIndex;
  }, [session]);

  const persistWorkout = useCallback(
    async (payload: LogWorkoutInput) => {
      setSaveStatus('saving');
      setSaveError(null);
      try {
        await onFinishWorkout(payload);
        clearActiveWorkoutSession();
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setSaveError(
          err instanceof Error
            ? err.message
            : 'No se pudo registrar la sesión. Intenta de nuevo.'
        );
      }
    },
    [onFinishWorkout]
  );

  if (!session && !summary) return null;

  const isSummaryView = summary !== null;
  const elapsedSeconds = session
    ? Math.max(0, Math.floor((now - session.startedAt) / 1000))
    : summary
      ? summary.durationMinutes * 60
      : 0;

  const handleDiscardConfirm = () => {
    setConfirmDiscard(false);
    restEndFiredForRef.current = null;
    onDiscardSession();
  };

  const handleCloseDone = () => {
    setSummary(null);
    setSaveError(null);
    restEndFiredForRef.current = null;
    onCloseCompleted();
  };

  // Summary view
  if (isSummaryView) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resumen de entrenamiento"
        className="fixed inset-0 z-50 bg-canvas text-ink flex flex-col"
      >
        <header className="px-4 py-3 border-b border-hairline bg-surface flex items-center justify-between gap-2">
          <div className="min-w-[44px]" />
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-semibold text-ink">
              {summary.routineName}
            </p>
            <p className="font-mono tabular-nums text-xs text-stone">
              {formatMMSS(summary.durationMinutes * 60)}
            </p>
          </div>
          <button
            type="button"
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            onClick={() => setMuted((prev) => !prev)}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
          >
            {muted ? (
              <VolumeX className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <Volume2 className="w-5 h-5" strokeWidth={1.75} />
            )}
          </button>
        </header>

        <ProgressBar value={100} max={100} tone="terracotta" size="sm" />

        <main className="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center justify-center text-center gap-6">
          <div className="space-y-3">
            <CheckCircle2
              className="h-12 w-12 text-success mx-auto"
              strokeWidth={1.75}
            />
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                ¡Rutina completada!
              </h2>
              <p className="text-sm text-stone">{summary.routineName}</p>
            </div>
          </div>

          <div className="w-full max-w-sm rounded-card border border-hairline bg-surface p-4 grid grid-cols-3 gap-3">
            <div>
              <p className="font-mono tabular-nums text-xl font-semibold text-ink">
                {summary.durationMinutes} min
              </p>
              <p className="text-xs text-stone mt-0.5">Duración</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-xl font-semibold text-ink">
                {summary.exerciseCount}
              </p>
              <p className="text-xs text-stone mt-0.5">Ejercicios</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-xl font-semibold text-ink">
                {summary.totalSets}
              </p>
              <p className="text-xs text-stone mt-0.5">Series</p>
            </div>
          </div>

          <div className="space-y-3 max-w-sm">
            {saveStatus === 'saving' && (
              <p className="text-xs text-stone">
                Registrando sesión en tu historial...
              </p>
            )}
            {saveStatus === 'saved' && (
              <p className="text-xs font-medium text-success">
                Sesión registrada en tu historial.
              </p>
            )}
            {saveStatus === 'error' && (
              <div className="space-y-2.5">
                <p className="text-xs text-danger" role="alert">
                  {saveError}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void persistWorkout(summary.payload)}
                >
                  Reintentar registro
                </Button>
              </div>
            )}
          </div>
        </main>

        <footer className="p-4 border-t border-hairline bg-surface pb-safe">
          <Button
            variant="accent"
            size="lg"
            fullWidth
            disabled={saveStatus === 'saving'}
            onClick={handleCloseDone}
          >
            Listo
          </Button>
        </footer>
      </div>
    );
  }

  // Active workout view
  const activeSession = session!;
  const currentExercise = activeSession.exercises[activeSession.exerciseIndex];
  const totalSetsForExercise = Math.max(1, currentExercise.sets || 1);
  const isLastStep =
    activeSession.exerciseIndex === activeSession.exercises.length - 1 &&
    activeSession.setIndex >= totalSetsForExercise - 1;
  const restSec = Math.max(0, Math.round(currentExercise.rest_seconds ?? 0));

  const restRemainingSec =
    activeSession.phase === 'rest' && activeSession.restEndsAt !== null
      ? Math.max(0, Math.ceil((activeSession.restEndsAt - now) / 1000))
      : 0;

  const handleCompleteStep = () => {
    unlockAudio();

    if (isLastStep) {
      const durationMinutes = Math.max(
        1,
        Math.round((Date.now() - activeSession.startedAt) / 60000)
      );
      const exercisesCompleted: CompletedExerciseItem[] =
        activeSession.exercises.map((ex) => {
          const exSets = Math.max(1, ex.sets || 1);
          return {
            name: ex.name,
            sets: exSets,
            sets_completed: exSets,
            reps: ex.reps || '',
            weight: ex.weight ?? null,
            completed: true,
          };
        });

      const payload: LogWorkoutInput = {
        log_date: toLocalDateString(),
        routine_id: activeSession.routineId || null,
        routine_name: activeSession.routineName,
        duration_minutes: durationMinutes,
        exercises_completed: exercisesCompleted,
      };

      const totalSets = activeSession.exercises.reduce(
        (sum, ex) => sum + Math.max(1, ex.sets || 1),
        0
      );

      setSummary({
        routineName: activeSession.routineName,
        durationMinutes,
        exerciseCount: activeSession.exercises.length,
        totalSets,
        payload,
      });
      setConfirmDiscard(false);
      void persistWorkout(payload);
      return;
    }

    const hasNextSet = activeSession.setIndex + 1 < totalSetsForExercise;
    const nextExerciseIndex = hasNextSet
      ? activeSession.exerciseIndex
      : activeSession.exerciseIndex + 1;
    const nextSetIndex = hasNextSet ? activeSession.setIndex + 1 : 0;

    if (restSec > 0) {
      const restEndsAt = Date.now() + restSec * 1000;
      restEndFiredForRef.current = null;
      onUpdateSession({
        ...activeSession,
        exerciseIndex: nextExerciseIndex,
        setIndex: nextSetIndex,
        phase: 'rest',
        restEndsAt,
        restDurationSeconds: restSec,
      });
    } else {
      onUpdateSession({
        ...activeSession,
        exerciseIndex: nextExerciseIndex,
        setIndex: nextSetIndex,
        phase: 'exercise',
        restEndsAt: null,
        restDurationSeconds: 0,
      });
    }
  };

  const handleAdd15Seconds = () => {
    unlockAudio();
    const base = Math.max(Date.now(), activeSession.restEndsAt ?? Date.now());
    const nextEndsAt = base + 15000;
    restEndFiredForRef.current = null;
    onUpdateSession({
      ...activeSession,
      restEndsAt: nextEndsAt,
      restDurationSeconds: activeSession.restDurationSeconds + 15,
    });
  };

  const handleSkipRest = () => {
    unlockAudio();
    restEndFiredForRef.current = null;
    onUpdateSession({
      ...activeSession,
      phase: 'exercise',
      restEndsAt: null,
      restDurationSeconds: 0,
    });
  };

  const primaryExerciseLabel = isLastStep
    ? 'Finalizar rutina'
    : totalSetsForExercise > 1
      ? `Completar serie ${activeSession.setIndex + 1}/${totalSetsForExercise}`
      : 'Completar ejercicio';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Entrenamiento guiado: ${activeSession.routineName}`}
      className="fixed inset-0 z-50 bg-canvas text-ink flex flex-col"
    >
      {/* Header */}
      <header className="px-4 py-3 border-b border-hairline bg-surface flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Salir del entrenamiento"
          onClick={() => setConfirmDiscard(true)}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold text-ink">
            {activeSession.routineName}
          </p>
          <p className="font-mono tabular-nums text-xs text-stone">
            {formatMMSS(elapsedSeconds)}
          </p>
        </div>

        <button
          type="button"
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          onClick={() => setMuted((prev) => !prev)}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors"
        >
          {muted ? (
            <VolumeX className="w-5 h-5" strokeWidth={1.75} />
          ) : (
            <Volume2 className="w-5 h-5" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {/* Overall progress */}
      <ProgressBar
        value={completedSetsCount}
        max={Math.max(1, totalSetsInRoutine)}
        tone="terracotta"
        size="sm"
      />

      {/* Body */}
      <main className="flex-1 overflow-y-auto px-4 py-6 flex flex-col">
        {confirmDiscard && (
          <div className="mb-6 rounded-card border border-danger/40 bg-surface p-4 space-y-3">
            <p className="text-sm font-medium text-ink">
              ¿Descartar sesión en curso?
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setConfirmDiscard(false)}
              >
                Seguir entrenando
              </Button>
              <Button
                variant="danger"
                size="md"
                fullWidth
                onClick={handleDiscardConfirm}
              >
                Descartar
              </Button>
            </div>
          </div>
        )}

        {activeSession.phase === 'exercise' ? (
          <div className="flex-1 flex flex-col justify-center space-y-5 max-w-md mx-auto w-full">
            <p className="font-mono tabular-nums text-xs text-stone">
              Ejercicio {activeSession.exerciseIndex + 1} de{' '}
              {activeSession.exercises.length} · Serie{' '}
              {activeSession.setIndex + 1} de {totalSetsForExercise}
            </p>

            <h2 className="text-2xl font-semibold tracking-tight text-ink">
              {currentExercise.name}
            </h2>

            {currentExercise.reps && (
              <p className="inline-flex self-start items-center rounded-xl border border-hairline bg-surface px-3 py-1.5 text-sm font-medium text-ink">
                Objetivo: {currentExercise.reps}
              </p>
            )}

            {currentExercise.video_url && (
              <a
                href={currentExercise.video_url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] self-start px-3 inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface text-sm font-medium text-terracotta hover:bg-subtle transition-colors"
              >
                <ExternalLink className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>Ver video del ejercicio</span>
              </a>
            )}

            {!isLastStep && (
              <p className="text-xs text-stone font-mono tabular-nums">
                {restSec > 0
                  ? `Descanso al completar: ${restSec} seg`
                  : 'Sin descanso al completar'}
              </p>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center space-y-6 max-w-md mx-auto w-full text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-terracotta">
              Descanso
            </p>

            <p className="font-mono tabular-nums text-6xl font-bold tracking-tight text-ink leading-none">
              {formatMMSS(restRemainingSec)}
            </p>

            <ProgressBar
              value={restRemainingSec}
              max={Math.max(1, activeSession.restDurationSeconds)}
              tone="terracotta"
            />

            <div className="rounded-card border border-hairline bg-surface p-4 text-left space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-stone">
                Siguiente
              </p>
              <p className="text-base font-semibold text-ink truncate">
                {currentExercise.name}
              </p>
              <p className="font-mono tabular-nums text-xs text-stone">
                Serie {activeSession.setIndex + 1} de {totalSetsForExercise}
                {currentExercise.reps ? ` · ${currentExercise.reps}` : ''}
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Fixed Footer */}
      <footer className="p-4 border-t border-hairline bg-surface pb-safe">
        {activeSession.phase === 'exercise' ? (
          <Button
            variant="accent"
            size="lg"
            fullWidth
            onClick={handleCompleteStep}
          >
            {primaryExerciseLabel}
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="lg"
              onClick={handleAdd15Seconds}
            >
              +15s
            </Button>
            <Button
              variant="accent"
              size="lg"
              fullWidth
              onClick={handleSkipRest}
            >
              Omitir descanso
            </Button>
          </div>
        )}
      </footer>
    </div>
  );
}
