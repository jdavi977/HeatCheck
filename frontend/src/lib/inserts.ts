// import { supabase } from './supabase';

// calls the season_creation function in Supabase
// export const seasonCreation = async (
//   seasonName: string,
//   seasonStart: string,
//   seasonFinish: string,
//   leadTitle: string,
//   leadStatement: string,
//   pillarTitles: string[],
// ) => {
//   // keys must match the Postgres function's argument names
//   const { data, error } = await supabase.rpc('season_creation', {
//     s_name: seasonName,
//     s_start: seasonStart,
//     s_finish: seasonFinish,
//     l_title: leadTitle,
//     l_statement: leadStatement,
//     p_titles: pillarTitles,
//   });

//   if (error) throw error;
//   return data;
// };

// calling task_creation function from supabase
