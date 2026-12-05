import { ProgressBar } from '../../components/ui';
import type { WeeklyCompliance } from '../../hooks/useTraining';

export interface StreakBannerProps {
  weeklyCompliance: WeeklyCompliance;
}

export function StreakBanner({ weeklyCompliance }: StreakBannerProps) {
  const { completedThisWeek, plannedThisWeek, percentage } = weeklyCompliance;

  return (
    <section
      aria-label="Cumplimiento semanal"
      className="rounded-card bg-surface border border-hairline px-4 py-3"
    >
      <ProgressBar
        label="Cumplimiento semanal"
        value={completedThisWeek}
        max={Math.max(plannedThisWeek, 1)}
        tone={percentage >= 100 ? 'success' : 'terracotta'}
        size="sm"
        valueLabel={`${percentage}%`}
      />
    </section>
  );
}
