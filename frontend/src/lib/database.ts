import { supabase } from './supabase';
import { getDueStreaks, mergeCells, toCell, toTile } from './heatmaps';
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

/** The API returns at most this many rows per request. */
const PAGE_SIZE = 1000;

/** Every completion of the given actions. */
export const getActionCompletions = async (actionIds: string[]) => {
  const completions: { action_id: string; period_start: string }[] = [];

  // A long history can exceed one response, so read page by page in a fixed order.
  for (;;) {
    const { data, error } = await supabase
      .from('action_completion')
      .select('action_id, period_start')
      .in('action_id', actionIds)
      .order('period_start')
      .order('action_id')
      .range(completions.length, completions.length + PAGE_SIZE - 1);

    if (error) throw error;

    completions.push(...data);
    if (data.length < PAGE_SIZE) return completions;
  }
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

/** A pillar's daily progress as heatmap cells: one per day, oldest first, ending today. */
export const fetchPillarHeatmap = async (pillarId: string) => {
  const { data, error } = await supabase.rpc('get_pillar_daily_progress', {
    p_pillar_id: pillarId,
  });

  if (error) throw error;

  return data.map(toCell);
};

/**
 * How often the pillar's most frequent action repeats, and its progress per day, week or month to
 * match: oldest first, ending with the current one. Empty if no action has started.
 */
export const getPillarPeriods = async (pillarId: string) => {
  const { data, error } = await supabase
    .rpc('get_pillar_periods', { p_pillar_id: pillarId })
    // The latest ones: a long history of days can exceed the most rows the API returns.
    .order('periods_ago')
    .limit(PAGE_SIZE);

  if (error) throw error;

  return {
    frequency: data[0]?.frequency ?? 'daily',
    periods: data.map(({ done, expected }) => toTile(done, expected)).reverse(),
  };
};

/**
 * The goal's current streak in days, over all of its current pillars. A day counts when any task
 * due that day is done: the same streak the user's friends see.
 */
export const getGoalStreak = async (goalId: string) => {
  const pillars = await getPillarsData(goalId);
  const heatmaps = await Promise.all(
    pillars.map(({ id }) => fetchPillarHeatmap(id)),
  );
  return getDueStreaks(mergeCells(heatmaps)).current;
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

/** People whose name starts with `query`, leaving out the signed-in user. At most 20. */
export const searchProfiles = async (query: string) => {
  const { data, error } = await supabase.rpc('search_profiles', {
    p_query: query,
  });

  if (error) throw error;

  return data;
};

/** The signed-in user's friends and pending requests, by name. */
export const getFriendships = async () => {
  const { data, error } = await supabase.rpc('get_friendships');

  if (error) throw error;

  return data;
};

/** Sends a friend request, or accepts theirs if they already sent one. */
export const sendFriendRequest = async (userId: string) => {
  const { error } = await supabase.rpc('send_friend_request', {
    p_user_id: userId,
  });

  if (error) throw error;
};

export const acceptFriendRequest = async (userId: string) => {
  const { error } = await supabase.rpc('accept_friend_request', {
    p_user_id: userId,
  });

  if (error) throw error;
};

/** Cancels or declines a pending request. A request accepted in the meantime is left alone. */
export const removeFriendRequest = async (
  requesterId: string,
  addresseeId: string,
) => {
  const { error } = await supabase
    .from('friendships')
    .delete()
    .eq('requester_id', requesterId)
    .eq('addressee_id', addresseeId)
    .is('accepted_at', null);

  if (error) throw error;
};

/** Ends a friendship, whichever of the two sent the request. */
export const removeFriend = async (userId: string, friendId: string) => {
  const pair = [userId, friendId];
  const { error } = await supabase
    .from('friendships')
    .delete()
    .in('requester_id', pair)
    .in('addressee_id', pair)
    .not('accepted_at', 'is', null);

  if (error) throw error;
};

/**
 * A friend's active goal and the daily progress of its current pillars, or null if they have no
 * active goal.
 */
export const getFriendProgress = async (friendId: string) => {
  const { data, error } = await supabase.rpc('get_friend_progress', {
    p_user_id: friendId,
  });

  if (error) throw error;
  if (data.length === 0) return null;

  return {
    goal: data[0].goal_title,
    pillars: data
      .filter((row) => row.pillar_id !== null) // a goal with no pillars is one row without one
      .map((row) => ({
        id: row.pillar_id,
        title: row.pillar_title,
        cells: row.days.map((day, i) =>
          toCell({ day, expected: row.expected[i], done: row.done[i] }),
        ),
        frequency: row.frequency,
        periods: row.periods_done.map((done, i) =>
          toTile(done, row.periods_expected[i]),
        ),
      })),
  };
};
