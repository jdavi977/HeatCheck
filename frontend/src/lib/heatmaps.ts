import type { Frequency } from './database';
import type { Database } from './database.types';

/* Heatmap utilities */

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

/** Heatmap intensity: 0 = nothing done / nothing expected, 4 = everything done. */
export type Level = 0 | 1 | 2 | 3 | 4;

/** One row returned by the get_pillar_daily_progress SQL function. */
export interface PillarDayRow {
  day: string; // 'YYYY-MM-DD'
  expected: number;
  done: number;
}

/** One heatmap cell. `date`, `count` and `level` match react-activity-calendar's data shape. */
export interface HeatmapCell {
  date: string;
  count: number; // tasks completed that day (for tooltips)
  level: Level;
  expected: number; // tasks that applied that day (for tooltips)
  complete: boolean; // every expected task done; this is what a streak counts
}

export interface ActionPeriod {
  startDate: string;
  completed: boolean;
}

export interface ActionHeatmap {
  id: string;
  pillarId: string;
  title: string;
  frequency: Frequency;
  periods: ActionPeriod[];
  currentStreak: number;
}

/**
 * Map a day's done/expected to a 0-4 level.
 *
 * - Level 4 is reserved for a fully completed day, matching the rule
 *   "a day counts when every task due that day is done".
 * - Anything partial lands in 1-3, so a nearly finished day never looks finished.
 * - expected === 0 (no tasks applied yet) is level 0, same as "nothing done".
 */
export function toLevel(done: number, expected: number): Level {
  if (expected <= 0 || done <= 0) return 0;
  const ratio = Math.min(done / expected, 1); // clamp: guards against done > expected
  if (ratio >= 1) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

export function toCell(row: PillarDayRow): HeatmapCell {
  return {
    date: row.day,
    count: row.done,
    level: toLevel(row.done, row.expected),
    expected: row.expected,
    complete: row.expected > 0 && row.done >= row.expected,
  };
}

/** How many items in a row, counting back from the last, are complete. */
export function getCurrentStreak(completed: boolean[]): number {
  let streak = 0;
  for (let i = completed.length - 1; i >= 0 && completed[i]; i -= 1) {
    streak += 1;
  }
  return streak;
}

/* Action periods */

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

function getClosedPeriods(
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

/**
 * The closed periods (up to limit, oldest first) of each action, keyed by action id.
 */
export function getActionPeriods(
  actions: GoalAction[],
  metadataById: Map<string, GoalActionMetadata>,
  limit: number,
): Map<string, string[]> {
  return new Map(
    actions.map((action) => {
      const details = metadataById.get(action.id);
      if (!details) {
        throw new Error(
          `Could not load metadata for action "${action.title}".`,
        );
      }
      return [
        action.id,
        getClosedPeriods(
          details.start_date,
          action.current_period,
          action.frequency,
          limit,
        ),
      ];
    }),
  );
}

/**
 * Build action heatmaps from the fetched action metadata, periods, and completions.
 */
export function buildGoalActionHeatmaps({
  actions,
  metadataById,
  periodsByAction,
  completions,
}: GoalActionHeatmapData): ActionHeatmap[] {
  const completionsByAction = new Map<string, Set<string>>();

  for (const completion of completions) {
    const periods =
      completionsByAction.get(completion.action_id) ?? new Set<string>();
    periods.add(completion.period_start);
    completionsByAction.set(completion.action_id, periods);
  }

  return actions.map((action) => {
    const details = metadataById.get(action.id);
    if (!details) {
      throw new Error(`Could not load metadata for action "${action.title}".`);
    }

    const completedPeriods = completionsByAction.get(action.id) ?? new Set();
    const periods = (periodsByAction.get(action.id) ?? []).map((startDate) => ({
      startDate,
      completed: completedPeriods.has(startDate),
    }));
    return {
      id: action.id,
      pillarId: details.pillar_id,
      title: action.title,
      frequency: action.frequency,
      periods,
      currentStreak: getCurrentStreak(periods.map((p) => p.completed)),
    };
  });
}
