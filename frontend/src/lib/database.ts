import { supabase } from './supabase';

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

export const getActionsByFrequency = async (
  goalId: string,
  frequency: Frequency,
) => {
  const { data, error } = await supabase
    .from('actions')
    .select('id, title, frequency, difficulty, pillar:pillars!inner(title)')
    .eq('pillar.goal_id', goalId)
    .eq('frequency', frequency);

  if (error) throw error;

  return data;
};
