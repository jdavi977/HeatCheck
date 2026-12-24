import type { Database } from './database.types';

export type Frequency = Database['public']['Enums']['frequency'];
export type GoalAction =
  Database['public']['Functions']['get_today_actions']['Returns'][number];
export type GoalActionMetadata = Pick<
  Database['public']['Tables']['actions']['Row'],
  'id' | 'pillar_id' | 'start_date'
>;
export type GoalActionCompletion = Pick<
  Database['public']['Tables']['action_completion']['Row'],
  'action_id' | 'period_start'
>;

export interface GoalActionHeatmapData {
  actions: GoalAction[];
  metadataById: Map<string, GoalActionMetadata>;
  periodsByAction: Map<string, string[]>;
  completions: GoalActionCompletion[];
}

export function getDateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function monthlyPeriodStart(startDate: string, monthOffset: number): string {
  const [year, month, day] = startDate.split('-').map(Number);
  const firstOfTargetMonth = new Date(
    Date.UTC(year, month - 1 + monthOffset, 1),
  );
  const targetYear = firstOfTargetMonth.getUTCFullYear();
  const targetMonth = firstOfTargetMonth.getUTCMonth();
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

function isExpectedDate(date: string, startDate: string, frequency: Frequency) {
  if (date < startDate) return false;
  if (frequency === 'daily') return true;

  if (frequency === 'weekly') {
    const elapsedDays =
      (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) /
      86_400_000;
    return elapsedDays % 7 === 0;
  }

  const [year, month] = date.split('-').map(Number);
  const [startYear, startMonth] = startDate.split('-').map(Number);
  const monthOffset = (year - startYear) * 12 + month - startMonth;
  return date === monthlyPeriodStart(startDate, monthOffset);
}

export function getClosedPeriods(
  startDate: string,
  currentPeriod: string,
  frequency: Frequency,
  limit: number,
): string[] {
  const periods: string[] = [];
  for (
    let date = shiftDate(currentPeriod, -1);
    date >= startDate && periods.length < limit;
    date = shiftDate(date, -1)
  ) {
    if (isExpectedDate(date, startDate, frequency)) periods.push(date);
  }
  return periods.reverse();
}
