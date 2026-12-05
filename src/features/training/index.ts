export { TrainingView } from './TrainingView';
export type { TrainingViewProps } from './TrainingView';

export { WorkoutLoggerSheet } from './WorkoutLoggerSheet';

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
