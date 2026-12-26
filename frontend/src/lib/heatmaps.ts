import type { Frequency } from './database';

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
  counted: boolean; // the day counts toward a streak: for a pillar, every expected task done
}

/** What one square stands for at each frequency, and how many fill a single row. */
export const PERIODS: Record<Frequency, { unit: string; visible: number }> = {
  daily: { unit: 'day', visible: 14 },
  weekly: { unit: 'week', visible: 14 },
  monthly: { unit: 'month', visible: 7 },
};

/** A pillar's day, week or month: a heatmap cell without its date. */
export type PeriodTile = Omit<HeatmapCell, 'date'>;

export interface ActionPeriod {
  startDate: string;
  completed: boolean;
}

export interface ActionHeatmap {
  id: string;
  pillarId: string;
  title: string;
  frequency: Frequency;
  /** Every period since the action started, oldest first. The last one is still in progress. */
  periods: ActionPeriod[];
  streaks: { current: number; longest: number };
}

/**
 * Map a day's done/expected to a 0-4 level.
 *
 * - Level 4 is reserved for a fully completed day, matching the rule
 *   "a day counts when every task due that day is done".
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

export function toTile(done: number, expected: number): PeriodTile {
  return {
    count: done,
    level: toLevel(done, expected),
    expected,
    counted: expected > 0 && done >= expected,
  };
}

export function toCell(row: PillarDayRow): HeatmapCell {
  return { date: row.day, ...toTile(row.done, row.expected) };
}

/** The class that colours a square: by level, or an outline if nothing was due. */
export const shadeClass = (tile: PeriodTile) =>
  tile.expected === 0 ? 'cell--none-due' : `cell--${tile.level}`;

/** Classes for a square in a heatmap or strip, ringed if it is the current one. */
export const cellClass = (tile: PeriodTile, isCurrent: boolean) =>
  `cell ${shadeClass(tile)}${isCurrent ? ' cell--today' : ''}`;

/**
 * The current and longest run of completed items, oldest first. When the last item is still in
 * progress it can extend the current streak, but not break it.
 */
export function getStreaks(completed: boolean[], lastInProgress: boolean) {
  let current = 0;
  let longest = 0;
  completed.forEach((done, i) => {
    const isLast = i === completed.length - 1;
    if (done) current += 1;
    else if (!(isLast && lastInProgress)) current = 0;
    longest = Math.max(longest, current);
  });
  return { current, longest };
}

/**
 * Streaks of days, or of a pillar's weeks or months. One with no tasks due (before any action
 * started, between deadlines, or after every action was removed) neither counts nor breaks a
 * streak. The last one is the current one, which is still in progress.
 */
export function getDueStreaks(
  tiles: Pick<HeatmapCell, 'expected' | 'counted'>[],
) {
  const due = tiles.filter((tile) => tile.expected > 0);
  return getStreaks(
    due.map((tile) => tile.counted),
    due.at(-1) === tiles.at(-1),
  );
}

/**
 * Several pillars' heatmaps as one, oldest day first. A day's level is the average of its pillars,
 * each weighing the same however many tasks it has; pillars with nothing due that day are left
 * out. The day counts toward a streak when any task was done, so when any pillar is green.
 */
export function mergeCells(heatmaps: HeatmapCell[][]): HeatmapCell[] {
  const byDate = new Map<string, HeatmapCell[]>();
  for (const cell of heatmaps.flat()) {
    const day = byDate.get(cell.date);
    if (day) day.push(cell);
    else byDate.set(cell.date, [cell]);
  }

  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  return [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, pillars]) => {
      const due = pillars.filter((cell) => cell.expected > 0);
      const count = sum(due.map((cell) => cell.count));
      return {
        date,
        count,
        level: toLevel(
          sum(due.map((cell) => cell.count / cell.expected)),
          due.length,
        ),
        expected: sum(due.map((cell) => cell.expected)),
        counted: count > 0,
      };
    });
}

/* Action periods. The same rules as private.action_period_start in the database. */

/** Start of the period `index` periods after the action's first one. */
function periodStart(startDate: string, frequency: Frequency, index: number) {
  const [year, month, day] = startDate.split('-').map(Number);
  let start: number;
  if (frequency === 'monthly') {
    // Day 0 of the next month is this month's last day, for months too short for `day`.
    const lastDay = new Date(Date.UTC(year, month + index, 0)).getUTCDate();
    start = Date.UTC(year, month - 1 + index, Math.min(day, lastDay));
  } else {
    const days = frequency === 'weekly' ? index * 7 : index;
    start = Date.UTC(year, month - 1, day + days);
  }
  return new Date(start).toISOString().slice(0, 10);
}

/** The start of every period from the action's first to the one containing `today`. */
export function getPeriodStarts(
  startDate: string,
  frequency: Frequency,
  today: string,
): string[] {
  const starts: string[] = [];
  let start = startDate;
  while (start <= today) {
    starts.push(start);
    start = periodStart(startDate, frequency, starts.length);
  }
  return starts;
}
