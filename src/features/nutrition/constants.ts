import type { MealType } from '../../types/database';

export const MEAL_OPTIONS: ReadonlyArray<{ value: MealType; label: string }> = [
  { value: 'desayuno', label: 'Desayuno' },
  { value: 'almuerzo', label: 'Almuerzo' },
  { value: 'cena', label: 'Cena' },
  { value: 'snack', label: 'Snack' },
];

export const SERVING_UNITS: ReadonlyArray<string> = [
  'g',
  'ml',
  'unidad',
  'cda',
  'taza',
];

export function getSuggestedMealType(date: Date = new Date()): MealType {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'desayuno';
  if (hour >= 11 && hour < 16) return 'almuerzo';
  if (hour >= 16 && hour < 19) return 'snack';
  return 'cena';
}

export function formatSpanishDate(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) {
    return 'Hoy';
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const formatted = new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatMacroValue(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
