import { supabase } from './supabase';
import type { SupabaseClient } from '@supabase/supabase-js';

export type Frequency = 'daily' | 'weekly' | 'monthly';

export const getGoalData = async (userId: string) => {
  const { data, error } = await supabase
    .from('lead_goals')
    .select('*')
    .eq('user_id', userId);

  if (error) throw error;

  return data;
};

export const getActiveGoalId = async (userId: string) => {
  const { data, error } = await supabase
    .from('lead_goals')
    .select('id')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();

  if (error) throw error;

  return data?.id;
};

export const getTodayActions = async (goalId: string) => {
  const { data, error } = await supabase.rpc('get_today_actions', {
    p_goal_id: goalId,
  });

  if (error) throw error;

  return data;
};

export const getUserName = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;

  return data;
};

export const getPillarsData = async (goalId: string) => {
  const { data, error } = await supabase
    .from('pillars')
    .select('id, title')
    .eq('goal_id', goalId);

  if (error) throw error;

  return data;
};

export const addActionComplete = async (
  actionId: string,
  periodStart: string,
) => {
  const { error } = await supabase
    .from('action_completion')
    .insert({ action_id: actionId, period_start: periodStart });

  if (error) throw error;
};

export const removeActionComplete = async (
  actionId: string,
  periodStart: string,
) => {
  const { error } = await supabase
    .from('action_completion')
    .delete()
    .eq('action_id', actionId)
    .eq('period_start', periodStart);

  if (error) throw error;
};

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
 * Fetch a pillar's daily progress via the Postgres function and map it to heatmap cells.
 *
 * @param weeks Fixed lookback in weeks. Omit it to start at the pillar's
 *              earliest daily action (the function's default).
 *
 * If you use generated types, pass `SupabaseClient<Database>` and the result
 * is typed from `Database['public']['Functions']`. Otherwise the cast below applies.
 */
export async function fetchPillarHeatmap(
  supabase: SupabaseClient,
  pillarId: string,
  weeks?: number,
): Promise<HeatmapCell[]> {
  const { data, error } = await supabase.rpc('get_pillar_daily_progress', {
    p_pillar_id: pillarId,
    ...(weeks !== undefined && { p_weeks: weeks }),
  });

  if (error)
    throw new Error(`get_pillar_daily_progress failed: ${error.message}`);

  // Rows arrive ordered by day, one per calendar day, so no sorting or gap-filling is needed here.
  return ((data ?? []) as PillarDayRow[]).map(toCell);
}

function getDateInTimeZone(date: Date, timeZone: string): string {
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
 * Fetch actions through get_today_actions, then load each action's most recent
 * closed periods and mark which periods were completed.
 */
export async function fetchGoalActionHeatmaps(
  userId: string,
  goalId: string,
  limit = 13,
): Promise<ActionHeatmap[]> {
  const [{ data: profile, error: profileError }, actions] = await Promise.all([
    supabase.from('profiles').select('timezone').eq('id', userId).maybeSingle(),
    getTodayActions(goalId),
  ]);

  if (profileError) throw profileError;
  if (!profile) throw new Error('Could not find your profile timezone.');
  if (actions.length === 0) return [];

  const actionIds = actions.map((action) => action.id);
  const { data: metadata, error: metadataError } = await supabase
    .from('actions')
    .select('id, pillar_id, start_date')
    .in('id', actionIds);

  if (metadataError) throw metadataError;

  const metadataById = new Map(metadata.map((action) => [action.id, action]));
  const missingMetadata = actions.find(
    (action) => !metadataById.has(action.id),
  );
  if (missingMetadata) {
    throw new Error(
      `Could not load metadata for action "${missingMetadata.title}".`,
    );
  }

  const today = getDateInTimeZone(new Date(), profile.timezone);
  const periodsByAction = new Map(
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
  const earliestPeriod = [...periodsByAction.values()].flat().sort()[0];
  const completionsByAction = new Map<string, Set<string>>();

  if (earliestPeriod) {
    const { data: completions, error: completionError } = await supabase
      .from('action_completion')
      .select('action_id, period_start')
      .in('action_id', actionIds)
      .gte('period_start', earliestPeriod)
      .lte('period_start', today);

    if (completionError) throw completionError;

    for (const completion of completions) {
      const periods =
        completionsByAction.get(completion.action_id) ?? new Set<string>();
      periods.add(completion.period_start);
      completionsByAction.set(completion.action_id, periods);
    }
  }

  return actions.map((action) => {
    const details = metadataById.get(action.id);
    if (!details) {
      throw new Error(`Could not load metadata for action "${action.title}".`);
    }

    const completedPeriods =
      completionsByAction.get(action.id) ?? new Set<string>();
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
