import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { toCell, type HeatmapCell, type PillarDayRow } from './heatmaps';
import type { Enums } from './database.types';

export type Frequency = 'daily' | 'weekly' | 'monthly';
export type Difficulty = 'easy' | 'medium' | 'hard';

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

/** The start date and pillar of each given action. */
export const getActionMetadata = async (actionIds: string[]) => {
  const { data, error } = await supabase
    .from('actions')
    .select('id, pillar_id, start_date')
    .in('id', actionIds);

  if (error) throw error;

  return data;
};

/** Completions of the given actions whose period starts between from and to (inclusive). */
export const getActionCompletions = async (
  actionIds: string[],
  from: string,
  to: string,
) => {
  const { data, error } = await supabase
    .from('action_completion')
    .select('action_id, period_start')
    .in('action_id', actionIds)
    .gte('period_start', from)
    .lte('period_start', to);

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

export const getTimezone = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('timezone')
    .eq('id', userId)
    .single();

  if (error) throw error;

  return data.timezone;
};

/** The goal's current pillars: removed ones (with an end_date) are left out. */
export const getPillarsData = async (goalId: string) => {
  const { data, error } = await supabase
    .from('pillars')
    .select('id, title')
    .eq('goal_id', goalId)
    .is('end_date', null);

  if (error) throw error;

  return data;
};

/** Every current action under the goal's pillars; pillar_id says which pillar each belongs to. */
export const getActions = async (goalId: string) => {
  const { data, error } = await supabase
    .from('actions')
    .select(
      'id, title, frequency, difficulty, start_date, pillar_id, pillars!inner(goal_id)',
    )
    .eq('pillars.goal_id', goalId)
    .is('end_date', null);

  if (error) throw error;

  return data;
};

/** Deletes the action, or ends it if it has completions, so its history stays for stats. */
export const removeAction = async (actionId: string) => {
  const { error } = await supabase.rpc('remove_action', {
    p_action_id: actionId,
  });

  if (error) throw error;
};

/** Deletes the pillar, or ends it and its actions if any were completed. */
export const removePillar = async (pillarId: string) => {
  const { error } = await supabase.rpc('remove_pillar', {
    p_pillar_id: pillarId,
  });

  if (error) throw error;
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

  if (error) throw error;

  // Rows arrive ordered by day, one per calendar day, so no sorting or gap-filling is needed here.
  return ((data ?? []) as PillarDayRow[]).map(toCell);
}
export const addAction = async (
  title: string,
  pillarId: string,
  startDate: string,
  frequency: Frequency,
  difficulty: Difficulty,
) => {
  const { error } = await supabase.from('actions').insert({
    pillar_id: pillarId,
    title: title,
    start_date: startDate,
    frequency: frequency,
    difficulty: difficulty,
  });

  if (error) throw error;
};

export const insertLeadGoal = async (
  title: string,
  centerStatement: string,
  startDate: string,
  pillars: string[],
) => {
  const { error } = await supabase.rpc('goal_creation', {
    l_title: title,
    l_statement: centerStatement,
    l_start: startDate,
    p_titles: pillars,
  });

  if (error) throw error;
};

export const updateLeadGoal = async (
  goalId: string,
  title: string,
  centerStatement: string,
) => {
  const { error } = await supabase
    .from('lead_goals')
    .update({ title: title, center_statement: centerStatement })
    .eq('id', goalId);

  if (error) throw error;
};

export const addPillar = async (goalId: string, title: string) => {
  const { data, error } = await supabase
    .from('pillars')
    .insert({ goal_id: goalId, title: title })
    .select('id, title')
    .single();

  if (error) throw error;

  return data;
};

export const updatePillarTitle = async (pillarId: string, title: string) => {
  const { error } = await supabase
    .from('pillars')
    .update({ title: title })
    .eq('id', pillarId);

  if (error) throw error;
};

/** Ends the active goal: records how it went and the day it ended, and retires it. */
export const finishLeadGoal = async (
  goalId: string,
  status: Enums<'goal_completion_status'>,
  completedAt: string,
) => {
  const { error } = await supabase
    .from('lead_goals')
    .update({
      completion_status: status,
      completed_at: completedAt,
      is_active: false,
    })
    .eq('id', goalId)
    .eq('is_active', true);

  if (error) throw error;
};
