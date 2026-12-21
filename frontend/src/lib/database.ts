import { supabase } from './supabase';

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

export const getUserName = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;

  return data;
};

/** The profile's time zone, which the database uses for "today". See lib/dates.ts. */
export const getTimezone = async (userId: string) => {
  const { data, error } = await supabase
    .from('profiles')
    .select('timezone')
    .eq('id', userId)
    .single();

  if (error) throw error;

  return data.timezone;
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
