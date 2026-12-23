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

export interface ActionHeatmap {
  id: string;
  pillarId: string;
  title: string;
  frequency: Frequency;
  cells: HeatmapCell[];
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

function isExpectedDate(date: string, startDate: string, frequency: Frequency) {
  if (date < startDate) return false;
  if (frequency === 'daily') return true;
  if (frequency === 'weekly')
    return new Date(`${date}T00:00:00Z`).getUTCDay() === 1;
  return date.endsWith('-01');
}

/**
 * Fetch actions through get_today_actions, then load their visible completion
 * history and build calendar cells according to each action's frequency.
 */
export async function fetchGoalActionHeatmaps(
  userId: string,
  goalId: string,
  weeks = 13,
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
  const todayWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const rangeStart = shiftDate(today, -(todayWeekday + (weeks - 1) * 7));
  const { data: completions, error: completionError } = await supabase
    .from('action_completion')
    .select('action_id, period_start')
    .in('action_id', actionIds)
    .gte('period_start', rangeStart)
    .lte('period_start', today);

  if (completionError) throw completionError;

  const completedPeriods = new Map<string, Set<string>>();
  for (const completion of completions) {
    const periods =
      completedPeriods.get(completion.action_id) ?? new Set<string>();
    periods.add(completion.period_start);
    completedPeriods.set(completion.action_id, periods);
  }

  return actions.map((action) => {
    const details = metadataById.get(action.id);
    if (!details) {
      throw new Error(`Could not load metadata for action "${action.title}".`);
    }

    const periods = completedPeriods.get(action.id) ?? new Set<string>();
    const cells: HeatmapCell[] = [];
    for (let date = rangeStart; date <= today; date = shiftDate(date, 1)) {
      const expected = isExpectedDate(
        date,
        details.start_date,
        action.frequency,
      )
        ? 1
        : 0;
      const done = expected > 0 && periods.has(date) ? 1 : 0;
      cells.push({
        date,
        count: done,
        level: toLevel(done, expected),
        expected,
        complete: expected > 0 && done >= expected,
      });
    }

    return {
      id: action.id,
      pillarId: details.pillar_id,
      title: action.title,
      frequency: action.frequency,
      cells,
    };
  });
}
