import type { Frequency, GoalActionHeatmapData } from './helper';

/* Heatmap utilities */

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
 *   "a day counts when every daily task is done".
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
    let currentStreak = 0;
    for (let i = periods.length - 1; i >= 0 && periods[i].completed; i -= 1) {
      currentStreak += 1;
    }

    return {
      id: action.id,
      pillarId: details.pillar_id,
      title: action.title,
      frequency: action.frequency,
      periods,
      currentStreak,
    };
  });
}
