export { TrainingView } from './TrainingView';
export type { TrainingViewProps } from './TrainingView';

export { WorkoutLoggerSheet } from './WorkoutLoggerSheet';

export {
  GuidedWorkoutModal,
  loadActiveWorkoutSession,
  saveActiveWorkoutSession,
  clearActiveWorkoutSession,
  createActiveWorkoutSession,
} from './GuidedWorkoutModal';
export type { ActiveWorkoutSession } from './GuidedWorkoutModal';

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
