import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Button, ProgressBar } from '../../components/ui';
import {
  toLocalDateString,
  type LogWorkoutInput,
} from '../../hooks/useTraining';
import {
  getSharedAudioContext,
  isAudioUnlocked,
  subscribeAudioState,
  unlockIosAudio,
} from '../../lib/audio';
import {
  preloadVoiceCues,
  speakVoiceCue,
  stopVoicePlayback,
} from '../../lib/tts';
import { getSafeHttpUrl } from '../../lib/url';
import type {
  CompletedExerciseItem,
  ExerciseItem,
  Routine,
} from '../../types/database';

const ACTIVE_WORKOUT_KEY = 'jasonfit:v2:activeWorkout';
const PREP_DURATION_SECONDS = 5;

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

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getExerciseDurationSeconds(exercise: ExerciseItem): number {
  return exercise.duration_seconds && exercise.duration_seconds > 0
    ? Math.round(exercise.duration_seconds)
    : 0;
}

function enterExercisePhase(
  session: ActiveWorkoutSession,
  exerciseIndex: number,
  setIndex: number,
  nowMs: number
): ActiveWorkoutSession {
  const exercise = session.exercises[exerciseIndex];
  const durationSec = exercise ? getExerciseDurationSeconds(exercise) : 0;
  return {
    ...session,
    exerciseIndex,
    setIndex,
    phase: 'exercise',
    phaseEndsAt: durationSec > 0 ? nowMs + durationSec * 1000 : null,
    phaseDurationSeconds: durationSec,
    pausedRemainingMs: null,
  };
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
    phase: 'prep',
    phaseEndsAt: Date.now() + PREP_DURATION_SECONDS * 1000,
    phaseDurationSeconds: PREP_DURATION_SECONDS,
    pausedRemainingMs: null,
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
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() =>
    isAudioUnlocked()
  );
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>(
    'saving'
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const phaseEndFiredForRef = useRef<number | null>(null);
  const lastCountdownKeyRef = useRef<string | null>(null);
  const completionTriggeredRef = useRef(false);
  const lastSpokenPhaseKeyRef = useRef<string | null>(null);
  const completionSpokenRef = useRef(false);

  const isOpen = Boolean(session || summary);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [isOpen]);

  const getAudioContext = useCallback((): AudioContext | null => {
    return getSharedAudioContext();
  }, []);

  const unlockAudio = useCallback(() => {
    unlockIosAudio();
  }, []);

  useEffect(() => {
    return subscribeAudioState(setAudioUnlocked);
  }, []);

  const isSessionAudioActive = Boolean(session) && !summary && !muted;

  useEffect(() => {
    if (!isSessionAudioActive) return;

    const handlePointerDown = () => {
      if (!isAudioUnlocked()) {
        unlockIosAudio();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        getSharedAudioContext();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isSessionAudioActive]);

  const playCountdownTickBeep = useCallback(() => {
    if (!muted) {
      try {
        const ctx = getAudioContext();
        if (ctx) {
          const startAt = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, startAt);

          gain.gain.setValueAtTime(0.001, startAt);
          gain.gain.exponentialRampToValueAtTime(0.15, startAt + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.09);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(startAt);
          osc.stop(startAt + 0.095);
        }
      } catch {
        // Ignore audio playback errors
      }
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(35);
      }
    } catch {
      // Ignore vibration errors
    }
  }, [muted, getAudioContext]);

  const playPhaseEndBeep = useCallback(() => {
    if (!muted) {
      try {
        const ctx = getAudioContext();
        if (ctx) {
          const startAt = ctx.currentTime;
          const pulses: Array<{ offset: number; freq: number }> = [
            { offset: 0, freq: 880 },
            { offset: 0.14, freq: 1100 },
          ];

          pulses.forEach(({ offset, freq }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, startAt + offset);

            gain.gain.setValueAtTime(0.001, startAt + offset);
            gain.gain.exponentialRampToValueAtTime(0.18, startAt + offset + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + offset + 0.11);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(startAt + offset);
            osc.stop(startAt + offset + 0.115);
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
  }, [muted, getAudioContext]);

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

  const triggerFinishWorkout = useCallback(
    (activeSession: ActiveWorkoutSession) => {
      if (completionTriggeredRef.current) return;
      completionTriggeredRef.current = true;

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
    },
    [persistWorkout]
  );

  const advanceFromExercise = useCallback(
    (activeSession: ActiveWorkoutSession, nowMs: number) => {
      const currentExercise = activeSession.exercises[activeSession.exerciseIndex];
      if (!currentExercise) return;

      const totalSetsForExercise = Math.max(1, currentExercise.sets || 1);
      const isLastStep =
        activeSession.exerciseIndex === activeSession.exercises.length - 1 &&
        activeSession.setIndex >= totalSetsForExercise - 1;

      if (isLastStep) {
        triggerFinishWorkout(activeSession);
        return;
      }

      const hasNextSet = activeSession.setIndex + 1 < totalSetsForExercise;
      const nextExerciseIndex = hasNextSet
        ? activeSession.exerciseIndex
        : activeSession.exerciseIndex + 1;
      const nextSetIndex = hasNextSet ? activeSession.setIndex + 1 : 0;
      const restSec = Math.max(0, Math.round(currentExercise.rest_seconds ?? 0));

      phaseEndFiredForRef.current = null;
      lastCountdownKeyRef.current = null;

      if (restSec > 0) {
        onUpdateSession({
          ...activeSession,
          exerciseIndex: nextExerciseIndex,
          setIndex: nextSetIndex,
          phase: 'rest',
          phaseEndsAt: nowMs + restSec * 1000,
          phaseDurationSeconds: restSec,
          pausedRemainingMs: null,
        });
      } else {
        onUpdateSession(
          enterExercisePhase(activeSession, nextExerciseIndex, nextSetIndex, nowMs)
        );
      }
    },
    [onUpdateSession, triggerFinishWorkout]
  );

  // Single 200ms real-clock interval for elapsed time, 3-2-1 countdown beeps, and auto transitions
  useEffect(() => {
    if (!session || summary) return;

    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);

      if (session.pausedRemainingMs !== null || session.phaseEndsAt === null) {
        return;
      }

      const remainingSec = Math.max(
        0,
        Math.ceil((session.phaseEndsAt - current) / 1000)
      );

      if (remainingSec >= 1 && remainingSec <= 3) {
        const tickKey = `${session.phase}:${session.exerciseIndex}:${session.setIndex}:${session.phaseEndsAt}:${remainingSec}`;
        if (lastCountdownKeyRef.current !== tickKey) {
          lastCountdownKeyRef.current = tickKey;
          playCountdownTickBeep();
        }
      }

      if (current >= session.phaseEndsAt) {
        if (phaseEndFiredForRef.current !== session.phaseEndsAt) {
          phaseEndFiredForRef.current = session.phaseEndsAt;
          playPhaseEndBeep();

          if (session.phase === 'prep' || session.phase === 'rest') {
            lastCountdownKeyRef.current = null;
            onUpdateSession(
              enterExercisePhase(
                session,
                session.exerciseIndex,
                session.setIndex,
                current
              )
            );
          } else {
            advanceFromExercise(session, current);
          }
        }
      }
    }, 200);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    session,
    summary,
    onUpdateSession,
    playCountdownTickBeep,
    playPhaseEndBeep,
    advanceFromExercise,
  ]);

  // Screen Wake Lock API: keep screen awake while active and not paused
  const isWakeLockActive =
    Boolean(session) && !summary && session?.pausedRemainingMs === null;

  useEffect(() => {
    if (!isWakeLockActive) return;

    const nav = navigator as unknown as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const requestWakeLock = async () => {
      try {
        const acquired = await nav.wakeLock!.request('screen');
        if (cancelled) {
          await acquired.release().catch(() => {});
          return;
        }
        sentinel = acquired;
      } catch {
        // Ignore Wake Lock unsupported or denied errors
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void requestWakeLock();
      }
    };

    void requestWakeLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [isWakeLockActive]);

  // Preload TTS voice cues when a session starts
  const sessionStartedAt = session?.startedAt ?? null;
  const sessionExercises = session?.exercises ?? null;

  useEffect(() => {
    if (sessionStartedAt === null || !sessionExercises || sessionExercises.length === 0) {
      return;
    }

    const phrases: string[] = [`Prepárate. ${sessionExercises[0].name}`];
    for (const ex of sessionExercises) {
      phrases.push(ex.name);
      phrases.push(`Descanso. Siguiente: ${ex.name}`);
    }
    phrases.push('Rutina completada');

    preloadVoiceCues(phrases);
  }, [sessionStartedAt, sessionExercises]);

  // Announce phase transitions automatically
  useEffect(() => {
    if (!session || summary || muted || session.pausedRemainingMs !== null) {
      return;
    }

    const phaseKey = `${session.startedAt}:${session.phase}:${session.exerciseIndex}:${session.setIndex}`;
    if (lastSpokenPhaseKeyRef.current === phaseKey) {
      return;
    }
    lastSpokenPhaseKeyRef.current = phaseKey;

    const currentEx = session.exercises[session.exerciseIndex];
    if (!currentEx) return;

    const phrase =
      session.phase === 'prep'
        ? `Prepárate. ${currentEx.name}`
        : session.phase === 'rest'
          ? `Descanso. Siguiente: ${currentEx.name}`
          : currentEx.name;

    void speakVoiceCue(phrase, getAudioContext());
  }, [session, summary, muted, getAudioContext]);

  // Announce routine completion once
  useEffect(() => {
    if (summary && !muted && !completionSpokenRef.current) {
      completionSpokenRef.current = true;
      void speakVoiceCue('Rutina completada', getAudioContext());
    }
  }, [summary, muted, getAudioContext]);

  // Stop voice playback when muted or unmounted
  useEffect(() => {
    if (muted) {
      stopVoicePlayback();
    }
  }, [muted]);

  useEffect(() => {
    return () => {
      stopVoicePlayback();
    };
  }, []);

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

  if (!session && !summary) return null;

  const isSummaryView = summary !== null;
  const elapsedSeconds = session
    ? Math.max(0, Math.floor((now - session.startedAt) / 1000))
    : summary
      ? summary.durationMinutes * 60
      : 0;

  const resetRefs = () => {
    phaseEndFiredForRef.current = null;
    lastCountdownKeyRef.current = null;
    completionTriggeredRef.current = false;
    lastSpokenPhaseKeyRef.current = null;
    completionSpokenRef.current = false;
    stopVoicePlayback();
  };

  const handleDiscardConfirm = () => {
    setConfirmDiscard(false);
    resetRefs();
    onDiscardSession();
  };

  const handleCloseDone = () => {
    setSummary(null);
    setSaveError(null);
    resetRefs();
    onCloseCompleted();
  };

  // Summary view
  if (isSummaryView) {
    return (
      <dialog
        ref={dialogRef}
        aria-label="Resumen de entrenamiento"
        onCancel={(e) => {
          e.preventDefault();
          if (saveStatus !== 'saving') {
            handleCloseDone();
          }
        }}
        className="m-0 p-0 max-w-none max-h-none w-full h-full bg-canvas text-ink open:flex flex-col border-0"
      >
        <div className="sr-only" role="status" aria-live="polite">
          Rutina completada
        </div>
        <header className="px-4 py-3 pt-safe border-b border-hairline bg-surface flex items-center justify-between gap-2">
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

        <ProgressBar
          value={100}
          max={100}
          tone="terracotta"
          size="sm"
          ariaLabel="Progreso de la rutina"
        />

        <div className="flex-1 overflow-y-auto px-4 py-8 flex flex-col items-center justify-center text-center gap-6">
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
        </div>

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
      </dialog>
    );
  }

  // Active workout view
  const activeSession = session!;
  const currentExercise = activeSession.exercises[activeSession.exerciseIndex];
  const safeExerciseVideoUrl = getSafeHttpUrl(currentExercise.video_url);
  const totalSetsForExercise = Math.max(1, currentExercise.sets || 1);
  const exerciseDurationSec = getExerciseDurationSeconds(currentExercise);
  const isLastStep =
    activeSession.exerciseIndex === activeSession.exercises.length - 1 &&
    activeSession.setIndex >= totalSetsForExercise - 1;
  const restSec = Math.max(0, Math.round(currentExercise.rest_seconds ?? 0));

  const isPaused = activeSession.pausedRemainingMs !== null;
  const isTimedPhase =
    activeSession.phase === 'prep' ||
    activeSession.phase === 'rest' ||
    activeSession.phaseEndsAt !== null ||
    isPaused;

  const remainingSec = isPaused
    ? Math.max(0, Math.ceil((activeSession.pausedRemainingMs ?? 0) / 1000))
    : activeSession.phaseEndsAt !== null
      ? Math.max(0, Math.ceil((activeSession.phaseEndsAt - now) / 1000))
      : 0;

  const handleTogglePause = () => {
    unlockAudio();
    if (isPaused) {
      phaseEndFiredForRef.current = null;
      lastCountdownKeyRef.current = null;
      onUpdateSession({
        ...activeSession,
        phaseEndsAt: Date.now() + activeSession.pausedRemainingMs!,
        pausedRemainingMs: null,
      });
      return;
    }

    if (activeSession.phaseEndsAt !== null) {
      const rem = Math.max(1000, activeSession.phaseEndsAt - Date.now());
      onUpdateSession({
        ...activeSession,
        phaseEndsAt: null,
        pausedRemainingMs: rem,
      });
    }
  };

  const handleAdd15Seconds = () => {
    unlockAudio();
    if (isPaused) {
      onUpdateSession({
        ...activeSession,
        pausedRemainingMs: (activeSession.pausedRemainingMs ?? 0) + 15000,
        phaseDurationSeconds: activeSession.phaseDurationSeconds + 15,
      });
      return;
    }

    const base = Math.max(Date.now(), activeSession.phaseEndsAt ?? Date.now());
    phaseEndFiredForRef.current = null;
    lastCountdownKeyRef.current = null;
    onUpdateSession({
      ...activeSession,
      phaseEndsAt: base + 15000,
      phaseDurationSeconds: activeSession.phaseDurationSeconds + 15,
    });
  };

  const handleStartNowOrSkip = () => {
    unlockAudio();
    phaseEndFiredForRef.current = null;
    lastCountdownKeyRef.current = null;
    onUpdateSession(
      enterExercisePhase(
        activeSession,
        activeSession.exerciseIndex,
        activeSession.setIndex,
        Date.now()
      )
    );
  };

  const handleCompleteStep = () => {
    unlockAudio();
    advanceFromExercise(activeSession, Date.now());
  };

  const manualPrimaryLabel = isLastStep
    ? 'Finalizar rutina'
    : totalSetsForExercise > 1
      ? `Completar serie ${activeSession.setIndex + 1}/${totalSetsForExercise}`
      : 'Completar ejercicio';

  const timedPrimaryLabel = isLastStep ? 'Finalizar' : 'Completar';
  const liveAnnouncement =
    activeSession.phase === 'prep'
      ? `Prepárate. ${currentExercise.name}`
      : activeSession.phase === 'rest'
        ? `Descanso. Siguiente: ${currentExercise.name}`
        : currentExercise.name;

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Entrenamiento guiado: ${activeSession.routineName}`}
      onCancel={(e) => {
        e.preventDefault();
        setConfirmDiscard(true);
      }}
      className="m-0 p-0 max-w-none max-h-none w-full h-full bg-canvas text-ink open:flex flex-col border-0"
    >
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>
      {/* Header */}
      <header className="px-4 py-3 pt-safe border-b border-hairline bg-surface flex items-center justify-between gap-2">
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
        ariaLabel="Progreso de la rutina"
      />

      {!muted && !audioUnlocked && (
        <div className="px-4 pt-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              unlockIosAudio();
              setAudioUnlocked(isAudioUnlocked());
              playCountdownTickBeep();
            }}
            className="min-h-[44px] px-4 rounded-xl bg-subtle border border-hairline text-xs font-medium text-ink inline-flex items-center gap-2 hover:bg-surface active:scale-[0.98] transition-all"
          >
            <Volume2 className="w-4 h-4 text-terracotta shrink-0" strokeWidth={1.75} />
            <span>Tocar para activar audio</span>
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-6 flex flex-col">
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

        {activeSession.phase === 'prep' ? (
          <div className="flex-1 flex flex-col justify-center space-y-6 max-w-md mx-auto w-full text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-terracotta">
              {isPaused ? 'Preparación · En pausa' : 'Prepárate'}
            </p>

            <p className="font-mono tabular-nums text-6xl font-bold tracking-tight text-ink leading-none">
              {formatMMSS(remainingSec)}
            </p>

            <ProgressBar
              value={remainingSec}
              max={Math.max(1, activeSession.phaseDurationSeconds)}
              tone="terracotta"
              ariaLabel="Tiempo de preparación restante"
            />

            <div className="rounded-card border border-hairline bg-surface p-4 text-left space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-stone">
                Primer ejercicio
              </p>
              <p className="text-base font-semibold text-ink truncate">
                {currentExercise.name}
              </p>
              <p className="font-mono tabular-nums text-xs text-stone">
                Serie 1 de {totalSetsForExercise}
                {exerciseDurationSec > 0 ? ` · ${exerciseDurationSec}s` : ''}
                {currentExercise.reps ? ` · ${currentExercise.reps}` : ''}
              </p>
            </div>
          </div>
        ) : activeSession.phase === 'exercise' ? (
          isTimedPhase ? (
            <div className="flex-1 flex flex-col justify-center space-y-5 max-w-md mx-auto w-full">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono tabular-nums text-xs text-stone">
                  Ejercicio {activeSession.exerciseIndex + 1} de{' '}
                  {activeSession.exercises.length} · Serie{' '}
                  {activeSession.setIndex + 1} de {totalSetsForExercise}
                </p>
                <span
                  className={
                    isPaused
                      ? 'text-xs font-semibold uppercase tracking-wider text-terracotta'
                      : 'text-xs font-medium uppercase tracking-wider text-stone'
                  }
                >
                  {isPaused ? 'En pausa' : 'Automático'}
                </span>
              </div>

              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                {currentExercise.name}
              </h2>

              <div className="py-2 space-y-4 text-center">
                <p className="font-mono tabular-nums text-6xl font-bold tracking-tight text-ink leading-none">
                  {formatMMSS(remainingSec)}
                </p>
                <ProgressBar
                  value={remainingSec}
                  max={Math.max(1, activeSession.phaseDurationSeconds)}
                  tone="terracotta"
                  ariaLabel="Tiempo de ejercicio restante"
                />
              </div>

              {currentExercise.reps && (
                <p className="inline-flex self-start items-center rounded-xl border border-hairline bg-surface px-3 py-1.5 text-sm font-medium text-ink">
                  Objetivo: {currentExercise.reps}
                </p>
              )}

              {safeExerciseVideoUrl && (
                <a
                  href={safeExerciseVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] self-start px-3 inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface text-sm font-medium text-terracotta hover:bg-subtle transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Ver video del ejercicio</span>
                </a>
              )}

              <p className="text-xs text-stone font-mono tabular-nums">
                {!isLastStep
                  ? restSec > 0
                    ? `Al terminar: descanso de ${restSec} seg`
                    : 'Al terminar: siguiente ejercicio'
                  : 'Última serie de la rutina'}
              </p>
            </div>
          ) : (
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

              {safeExerciseVideoUrl && (
                <a
                  href={safeExerciseVideoUrl}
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
          )
        ) : (
          <div className="flex-1 flex flex-col justify-center space-y-6 max-w-md mx-auto w-full text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-terracotta">
              {isPaused ? 'Descanso · En pausa' : 'Descanso'}
            </p>

            <p className="font-mono tabular-nums text-6xl font-bold tracking-tight text-ink leading-none">
              {formatMMSS(remainingSec)}
            </p>

            <ProgressBar
              value={remainingSec}
              max={Math.max(1, activeSession.phaseDurationSeconds)}
              tone="terracotta"
              ariaLabel="Tiempo de descanso restante"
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
                {exerciseDurationSec > 0 ? ` · ${exerciseDurationSec}s` : ''}
                {currentExercise.reps ? ` · ${currentExercise.reps}` : ''}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Fixed Footer */}
      <footer className="p-4 border-t border-hairline bg-surface pb-safe">
        {activeSession.phase === 'prep' ? (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="lg"
              aria-label={isPaused ? 'Reanudar preparación' : 'Pausar preparación'}
              onClick={handleTogglePause}
            >
              {isPaused ? (
                <Play className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Pause className="w-4 h-4" strokeWidth={1.75} />
              )}
              <span>{isPaused ? 'Reanudar' : 'Pausar'}</span>
            </Button>
            <Button
              variant="accent"
              size="lg"
              fullWidth
              onClick={handleStartNowOrSkip}
            >
              Empezar ya
            </Button>
          </div>
        ) : activeSession.phase === 'exercise' ? (
          isTimedPhase ? (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="lg"
                aria-label={isPaused ? 'Reanudar ejercicio' : 'Pausar ejercicio'}
                onClick={handleTogglePause}
                className="min-w-[44px] px-3"
              >
                {isPaused ? (
                  <Play className="w-5 h-5" strokeWidth={1.75} />
                ) : (
                  <Pause className="w-5 h-5" strokeWidth={1.75} />
                )}
              </Button>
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
                onClick={handleCompleteStep}
              >
                {timedPrimaryLabel}
              </Button>
            </div>
          ) : (
            <Button
              variant="accent"
              size="lg"
              fullWidth
              onClick={handleCompleteStep}
            >
              {manualPrimaryLabel}
            </Button>
          )
        ) : (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="lg"
              aria-label={isPaused ? 'Reanudar descanso' : 'Pausar descanso'}
              onClick={handleTogglePause}
              className="min-w-[44px] px-3"
            >
              {isPaused ? (
                <Play className="w-5 h-5" strokeWidth={1.75} />
              ) : (
                <Pause className="w-5 h-5" strokeWidth={1.75} />
              )}
            </Button>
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
              onClick={handleStartNowOrSkip}
            >
              Omitir
            </Button>
          </div>
        )}
      </footer>
    </dialog>
  );
}
