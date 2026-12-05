import { useMemo } from 'react';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { WeeklyPlan, WorkoutLog } from '../../types/database';

export interface StreakContributionGridProps {
  workoutLogs: WorkoutLog[];
  weeklyPlan: WeeklyPlan[];
}

interface DayCell {
  dateStr: string;
  day: number;
  status: 'trained' | 'missed' | 'rest' | 'today' | 'future';
}

const SHORT_MONTHS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAY_ROW_LABELS: Record<number, string> = {
  0: 'Lun',
  2: 'Mié',
  4: 'Vie',
};

const STATUS_LABEL: Record<DayCell['status'], string> = {
  trained: 'Entrenado',
  missed: 'Sin entrenar',
  rest: 'Descanso',
  today: 'Hoy (pendiente)',
  future: 'Próximo',
};

export function StreakContributionGrid({
  workoutLogs,
  weeklyPlan,
}: StreakContributionGridProps) {
  const today = new Date();
  const todayStr = toLocalDateString(today);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const loggedDates = useMemo(
    () => new Set(workoutLogs.map((l) => l.log_date)),
    [workoutLogs]
  );

  const restDays = useMemo(
    () =>
      new Set(weeklyPlan.filter((p) => p.is_rest_day).map((p) => p.day_of_week)),
    [weeklyPlan]
  );

  /** Build columns (weeks of the current month) × 7 rows (Lun..Dom), GitHub-style */
  const weeks = useMemo(() => {
    const firstOfMonth = new Date(currentYear, currentMonth, 1);
    const firstDow = getDayOfWeekIndex(toLocalDateString(firstOfMonth)); // 0=L .. 6=D
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const totalSlots = firstDow + daysInMonth;
    const weekCount = Math.ceil(totalSlots / 7);

    const grid: (DayCell | null)[][] = Array.from({ length: weekCount }, () =>
      Array.from({ length: 7 }, () => null)
    );

    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(currentMonth + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${currentYear}-${m}-${d}`;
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
  }, [currentYear, currentMonth, loggedDates, restDays, todayStr]);

  return (
    <div className="inline-flex flex-col items-end gap-2">
      {/* GitHub-style compact matrix: month label + Lun/Mié/Vie rows × current month weeks */}
      <div className="inline-flex items-end gap-2">
        {/* Alternating weekday labels */}
        <div className="grid grid-rows-7 gap-[3px] shrink-0">
          {Array.from({ length: 7 }, (_, rowIdx) => (
            <span
              key={rowIdx}
              className="h-[11px] flex items-center text-[10px] text-stone leading-none select-none"
            >
              {WEEKDAY_ROW_LABELS[rowIdx] ?? ''}
            </span>
          ))}
        </div>

        {/* Month header + week columns */}
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-stone leading-none">
            {SHORT_MONTHS_ES[currentMonth]}
          </span>
          <div className="flex gap-[3px]">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                {week.map((cell, dIdx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${wIdx}-${dIdx}`}
                        className="w-[11px] h-[11px]"
                        aria-hidden="true"
                      />
                    );
                  }

                  const cellClasses =
                    cell.status === 'trained'
                      ? 'bg-[#39D353] border-[#39D353]/80'
                      : cell.status === 'missed'
                        ? 'bg-[#EF4444] border-[#EF4444]/80'
                        : cell.status === 'rest'
                          ? 'bg-[#050506] border-[#242429]'
                          : cell.status === 'today'
                            ? 'bg-[#161B22] border-ink/70'
                            : 'bg-[#161B22] border-[#21262D]';

                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.day} ${SHORT_MONTHS_ES[currentMonth]} · ${STATUS_LABEL[cell.status]}`}
                      aria-label={`${cell.day} ${SHORT_MONTHS_ES[currentMonth]}: ${STATUS_LABEL[cell.status]}`}
                      className={`w-[11px] h-[11px] rounded-[2px] border ${cellClasses}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Minimalist legend */}
      <div className="flex items-center gap-2.5 text-[10px] text-stone leading-none">
        <span className="inline-flex items-center gap-1">
          <span className="w-[9px] h-[9px] rounded-[2px] bg-[#39D353]" aria-hidden="true" />
          Entreno
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-[9px] h-[9px] rounded-[2px] bg-[#EF4444]" aria-hidden="true" />
          Falta
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            className="w-[9px] h-[9px] rounded-[2px] bg-[#050506] border border-[#242429]"
            aria-hidden="true"
          />
          Descanso
        </span>
      </div>
    </div>
  );
}
