import { useMemo, useState } from 'react';
import { getDayOfWeekIndex, toLocalDateString } from '../../hooks/useTraining';
import type { WeeklyPlan, WorkoutLog } from '../../types/database';

export interface StreakContributionGridProps {
  workoutLogs: WorkoutLog[];
  weeklyPlan: WeeklyPlan[];
}

interface DayCell {
  dateStr: string;
  day: number;
  status: 'trained' | 'missed' | 'today' | 'neutral' | 'future';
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

const WEEKDAY_SHORT_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const STATUS_LABEL: Record<DayCell['status'], string> = {
  trained: 'Entrenado',
  missed: 'Sin entrenar',
  today: 'Hoy (pendiente)',
  neutral: 'Sin registro',
  future: 'Próximo',
};

export function StreakContributionGrid({
  workoutLogs,
  weeklyPlan,
}: StreakContributionGridProps) {
  const [today] = useState(() => new Date());
  const todayStr = toLocalDateString(today);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();

  const loggedDates = useMemo(
    () => new Set(workoutLogs.map((l) => l.log_date)),
    [workoutLogs]
  );

  const trackingStartDate = useMemo(() => {
    if (workoutLogs.length === 0) return null;
    let earliest = workoutLogs[0].log_date;
    for (const log of workoutLogs) {
      if (log.log_date < earliest) earliest = log.log_date;
    }
    return earliest;
  }, [workoutLogs]);

  const activeDays = useMemo(() => {
    const restDays = new Set(
      weeklyPlan.filter((p) => p.is_rest_day).map((p) => p.day_of_week)
    );
    return [0, 1, 2, 3, 4, 5, 6].filter((dow) => !restDays.has(dow));
  }, [weeklyPlan]);

  /** Build columns (weeks of the current month) × active training rows, GitHub-style */
  const weeks = useMemo(() => {
    if (activeDays.length === 0) return [];

    const dowToRow = new Map<number, number>();
    activeDays.forEach((dow, idx) => {
      dowToRow.set(dow, idx);
    });

    const firstOfMonth = new Date(currentYear, currentMonth, 1);
    const firstDow = getDayOfWeekIndex(toLocalDateString(firstOfMonth)); // 0=L .. 6=D
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const totalSlots = firstDow + daysInMonth;
    const weekCount = Math.ceil(totalSlots / 7);

    const grid: (DayCell | null)[][] = Array.from({ length: weekCount }, () =>
      Array.from({ length: activeDays.length }, () => null)
    );

    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(currentMonth + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      const dateStr = `${currentYear}-${m}-${d}`;
      const dow = getDayOfWeekIndex(dateStr);
      const rowIdx = dowToRow.get(dow);
      if (rowIdx === undefined) continue;

      const weekIdx = Math.floor((firstDow + day - 1) / 7);

      let status: DayCell['status'];
      if (loggedDates.has(dateStr)) {
        status = 'trained';
      } else if (dateStr === todayStr) {
        status = 'today';
      } else if (
        trackingStartDate !== null &&
        dateStr >= trackingStartDate &&
        dateStr < todayStr
      ) {
        status = 'missed';
      } else if (dateStr < todayStr) {
        status = 'neutral';
      } else {
        status = 'future';
      }

      grid[weekIdx][rowIdx] = { dateStr, day, status };
    }

    return grid;
  }, [activeDays, currentYear, currentMonth, loggedDates, trackingStartDate, todayStr]);

  if (activeDays.length === 0) {
    return (
      <div className="rounded-xl border border-hairline/70 bg-canvas/60 px-3 py-2.5 shrink-0">
        <p className="text-[11px] text-stone leading-snug">Sin días de entreno</p>
      </div>
    );
  }

  const rowTemplateStyle = {
    gridTemplateRows: `repeat(${activeDays.length}, 13px)`,
  };

  return (
    <div className="rounded-xl border border-hairline/70 bg-canvas/60 px-3 py-2.5 shrink-0">
      {/* GitHub-style compact matrix: month label + active training rows × current month weeks */}
      <div className="inline-flex items-end gap-2">
        {/* Weekday labels for active training days */}
        <div className="grid gap-[4px] shrink-0" style={rowTemplateStyle}>
          {activeDays.map((dow, rowIdx) => {
            const label =
              activeDays.length <= 4 || rowIdx % 2 === 0
                ? WEEKDAY_SHORT_ES[dow]
                : '';
            return (
              <span
                key={dow}
                className="h-[13px] flex items-center text-[10px] font-mono text-stone/75 leading-none select-none"
              >
                {label}
              </span>
            );
          })}
        </div>

        {/* Month header + week columns */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium text-stone tracking-wide leading-none">
            {SHORT_MONTHS_ES[currentMonth]}
          </span>
          <div className="flex gap-[4px]">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="grid gap-[4px]" style={rowTemplateStyle}>
                {week.map((cell, rIdx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${wIdx}-${rIdx}`}
                        className="w-[13px] h-[13px]"
                        aria-hidden="true"
                      />
                    );
                  }

                  const cellClasses =
                    cell.status === 'trained'
                      ? 'bg-[#39D353] border-[#39D353]/50 shadow-[0_0_6px_rgba(57,211,83,0.22)]'
                      : cell.status === 'missed'
                        ? 'bg-[#EF4444]/85 border-[#EF4444]/50'
                        : cell.status === 'today'
                          ? 'bg-[#1C2128] border-ink/80 ring-1 ring-ink/25'
                          : 'bg-[#161B22] border-[#21262D]';

                  return (
                    <div
                      key={cell.dateStr}
                      title={`${cell.day} ${SHORT_MONTHS_ES[currentMonth]} · ${STATUS_LABEL[cell.status]}`}
                      aria-label={`${cell.day} ${SHORT_MONTHS_ES[currentMonth]}: ${STATUS_LABEL[cell.status]}`}
                      className={`w-[13px] h-[13px] rounded-[3px] border ${cellClasses}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
