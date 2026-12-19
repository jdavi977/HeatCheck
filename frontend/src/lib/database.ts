import { supabase } from './supabase';

type Frequency = 'daily' | 'weekly' | 'monthly';

export const getActionsByFrequency = async (
  goalId: string,
  frequency: Frequency,
) => {
  const { data, error } = await supabase
    .from('actions')
    .select(
      `
      frequency,
      difficulty,
      action_title:title,
      pillar:pillars!inner (
        title
      )
    `,
    )
    .eq('pillars.goal_id', goalId)
    .eq('frequency', frequency);

  if (error) throw error;

  return data;
};

export const getActiveGoalData = async (userId: string) => {
  const { data, error } = await supabase
    .from('lead_goals')
    .select('*')
    .eq('user_id', userId);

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
    .select('title')
    .eq('goal_id', goalId);

  if (error) throw error;

  return data;
};
