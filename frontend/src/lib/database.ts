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
