import { Flame, Trophy, CheckCircle2 } from 'lucide-react';
import { ProgressBar } from '../../components/ui';
import type { StreakStats, WeeklyCompliance } from '../../hooks/useTraining';

export interface StreakBannerProps {
  streakStats: StreakStats;
  weeklyCompliance: WeeklyCompliance;
}

export function StreakBanner({ streakStats, weeklyCompliance }: StreakBannerProps) {
  const { currentStreak, bestStreak, totalWorkouts } = streakStats;
  const { completedThisWeek, plannedThisWeek, percentage } = weeklyCompliance;

  return (
    <section
      aria-label="Racha y cumplimiento semanal"
      className="rounded-card bg-surface border border-hairline overflow-hidden"
    >
      {/* Top terracotta accent row */}
      <div className="p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-terracotta text-white flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-stone uppercase tracking-wider">
              Racha actual
            </p>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-semibold text-ink leading-none">
                {currentStreak}
              </span>
              <span className="text-sm text-stone">
                {currentStreak === 1 ? 'día' : 'días'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0 text-right">
          <div>
            <div className="inline-flex items-center gap-1 text-xs text-stone">
              <Trophy className="w-3.5 h-3.5 text-terracotta" strokeWidth={1.75} />
              <span>Mejor</span>
            </div>
            <p className="font-mono tabular-nums text-lg font-semibold text-ink">
              {bestStreak}
            </p>
          </div>
          <div className="h-8 w-px bg-hairline" aria-hidden="true" />
          <div>
            <div className="inline-flex items-center gap-1 text-xs text-stone">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" strokeWidth={1.75} />
              <span>Total</span>
            </div>
            <p className="font-mono tabular-nums text-lg font-semibold text-ink">
              {totalWorkouts}
            </p>
          </div>
        </div>
      </div>

      {/* Hairline divider + Weekly compliance bar */}
      <div className="border-t border-hairline px-4 py-3 bg-canvas/40">
        <ProgressBar
          value={completedThisWeek}
          max={Math.max(plannedThisWeek, 1)}
          tone={percentage >= 100 ? 'success' : 'terracotta'}
          size="md"
          valueLabel={`${percentage}%`}
        />
      </div>
    </section>
  );
}
