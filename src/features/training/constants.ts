export const WEEK_DAYS: { dayOfWeek: number; label: string; short: string }[] = [
  { dayOfWeek: 0, label: 'Lunes', short: 'L' },
  { dayOfWeek: 1, label: 'Martes', short: 'M' },
  { dayOfWeek: 2, label: 'Miércoles', short: 'X' },
  { dayOfWeek: 3, label: 'Jueves', short: 'J' },
  { dayOfWeek: 4, label: 'Viernes', short: 'V' },
  { dayOfWeek: 5, label: 'Sábado', short: 'S' },
  { dayOfWeek: 6, label: 'Domingo', short: 'D' },
];

export const ROUTINE_CATEGORIES = [
  'Fuerza',
  'Hipertrofia',
  'Cardio',
  'Movilidad',
  'Full Body',
] as const;

export const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export function formatShortDateEs(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const month = MONTH_NAMES_ES[m - 1]?.slice(0, 3).toLowerCase() ?? '';
  return `${d} ${month}`;
}
