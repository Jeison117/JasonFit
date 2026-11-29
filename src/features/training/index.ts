export { TrainingView } from './TrainingView';
export type { TrainingViewProps } from './TrainingView';

export { StreakBanner } from './StreakBanner';
export { TodayWorkoutCard } from './TodayWorkoutCard';
export { WeeklyPlanner } from './WeeklyPlanner';
export { RoutineList } from './RoutineList';
export { RoutineFormSheet } from './RoutineFormSheet';
export { ComplianceCalendar } from './ComplianceCalendar';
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
