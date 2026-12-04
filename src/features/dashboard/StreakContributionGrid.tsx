import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { WeeklyPlan, WorkoutLog } from '../../types/database';
import { MONTH_NAMES_ES } from '../training/constants';

export interface StreakContributionGridProps {
  workoutLogs: WorkoutLog[];
  weeklyPlan: WeeklyPlan[];
}

interface DayCell {
  dateStr: string;
  day: number;
  status: 'trained' | 'missed' | 'rest' | 'today' | 'future';
}

const WEEKDAY_ROWS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

export function StreakContributionGrid({
  workoutLogs,
  weeklyPlan,
}: StreakContributionGridProps) {
  const today = new Date();
  const todayStr = toLocalDateString(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0..11

  const loggedDates = useMemo(
    () => new Set(workoutLogs.map((l) => l.log_date)),
    [workoutLogs]
  );

  const restDays = useMemo(
    () =>
      new Set(weeklyPlan.filter((p) => p.is_rest_day).map((p) => p.day_of_week)),
    [weeklyPlan]
  );

  /** Build columns (weeks of the month) × 7 rows (L..D), GitHub-style */
  const weeks = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const firstDow = getDayOfWeekIndex(toLocalDateString(firstOfMonth)); // 0=L .. 6=D
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const totalSlots = firstDow + daysInMonth;
    const weekCount = Math.ceil(totalSlots / 7);

    const grid: (DayCell | null)[][] = Array.from({ length: weekCount }, () =>
      Array.from({ length: 7 }, () => null)
    );

    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(viewMonth + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${viewYear}-${m}-${d}`;
      const dow = getDayOfWeekIndex(dateStr);
      const weekIdx = Math.floor((firstDow + day - 1) / 7);

      let status: DayCell['status'];
      if (loggedDates.has(dateStr)) {
        status = 'trained';
      } else if (restDays.has(dow)) {
        status = 'rest';
      } else if (dateStr === todayStr) {
        status = 'today';
      } else if (dateStr < todayStr) {
        status = 'missed';
      } else {
        status = 'future';
      }

      grid[weekIdx][dow] = { dateStr, day, status };
    }

    return grid;
  }, [viewYear, viewMonth, loggedDates, restDays, todayStr]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Month selector */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-ink">
          {MONTH_NAMES_ES[viewMonth]} {viewYear}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            aria-label="Mes anterior"
            onClick={goPrevMonth}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-stone hover:text-ink hover:bg-subtle transition-colors"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Mes siguiente"
            onClick={goNextMonth}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-stone hover:text-ink hover:bg-subtle transition-colors"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* GitHub-style matrix: rows = L..D, columns = weeks of the month */}
      <div className="flex items-start gap-2">
        {/* Weekday labels column */}
        <div className="grid grid-rows-7 gap-1.5 pt-5 shrink-0">
          {WEEKDAY_ROWS.map((label) => (
            <span
              key={label}
              className="h-5 flex items-center text-[10px] font-mono text-stone leading-none"
            >
              {label}
            </span>
          ))}
        </div>

        {/* Week columns */}
        <div
          className="grid gap-1.5 flex-1"
          style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
        >
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="space-y-1.5">
              <div className="text-center text-[10px] font-mono tabular-nums text-stone leading-none h-3.5">
                S{wIdx + 1}
              </div>
              <div className="grid grid-rows-7 gap-1.5">
                {week.map((cell, dIdx) => {
                  if (!cell) {
                    return <div key={`empty-${wIdx}-${dIdx}`} className="h-5" />;
                  }

                  const cellClasses =
                    cell.status === 'trained'
                      ? 'bg-[#22C55E] border-[#22C55E] text-[#052E16] font-semibold'
                      : cell.status === 'missed'
                        ? 'bg-[#DC2626] border-[#DC2626] text-white font-medium'
                        : cell.status === 'rest'
                          ? 'bg-[#050506] border-[#26262B] text-stone'
                          : cell.status === 'today'
                            ? 'bg-subtle border-ink/60 text-ink font-semibold'
                            : 'bg-subtle/40 border-hairline/60 text-stone/60';

                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.dateStr}`}
                      className={`h-5 rounded-[4px] border flex items-center justify-center font-mono tabular-nums text-[10px] leading-none ${cellClasses}`}
                    >
                      {cell.day}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="pt-1 flex flex-wrap items-center gap-4 text-[11px] text-stone">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#22C55E]" aria-hidden="true" />
          Entrenado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[3px] bg-[#DC2626]" aria-hidden="true" />
          Sin marcar
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-[3px] bg-[#050506] border border-[#26262B]"
            aria-hidden="true"
          />
          Descanso
        </span>
      </div>
    </div>
  );
}
