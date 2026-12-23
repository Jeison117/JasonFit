export { TrainingView } from './TrainingView';
export type { TrainingViewProps } from './TrainingView';

export { WorkoutLoggerSheet } from './WorkoutLoggerSheet';

export { GuidedWorkoutModal } from './GuidedWorkoutModal';

export {
  loadActiveWorkoutSession,
  saveActiveWorkoutSession,
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
} from './guidedWorkoutSession';
export type { ActiveWorkoutSession } from './guidedWorkoutSession';

export {
  useTraining,
  computeStreakStats,
  computeWeeklyCompliance,
  toLocalDateString,
  getDayOfWeekIndex,
} from '../../hooks/useTraining';
export type {
  StreakStats,
  WeeklyCompliance,
  RoutineInput,
  LogWorkoutInput,
} from '../../hooks/useTraining';
