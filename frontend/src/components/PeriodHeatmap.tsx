import { parseDate, shortMonth } from '../lib/dates';
import { shadeClass, type PeriodTile } from '../lib/heatmaps';
import { plural } from '../lib/text';
import '../styles/heatmaps.css';

export const VISIBLE_WEEKS = 24;
export const VISIBLE_MONTHS = 12;
const WEEK_ROWS = [1, 2, 3, 4, 5];

const NOTHING_DUE: PeriodTile = {
  count: 0,
  level: 0,
  expected: 0,
  counted: false,
};

interface PeriodHeatmapProps {
  title: string;
  /** One tile per week or month, oldest first and ending with the current one. */
  periods: PeriodTile[];
  /** YYYY-MM-DD, in the pillar owner's time zone. */
  today: string;
}

/** The latest `length` tiles, filled up at the start so a new pillar's map is full size. */
function latest(periods: PeriodTile[], length: number) {
  const visible = periods.slice(-length);
  const missing = Array<PeriodTile>(length - visible.length).fill(NOTHING_DUE);
  return [...missing, ...visible];
}

const countDue = (tiles: PeriodTile[]) =>
  tiles.filter((tile) => tile.expected > 0).length;
/** Weeks or months with any task done. Streaks are stricter: they need every task done. */
const countActive = (tiles: PeriodTile[]) =>
  tiles.filter((tile) => tile.count > 0).length;

const describe = ({ count, expected }: PeriodTile) =>
  expected === 0 ? 'no tasks' : `${count} of ${expected} tasks done`;

const label = (title: string, tiles: PeriodTile[], unit: string) =>
  `${title} heatmap, last ${plural(tiles.length, unit)}: at least one task done in ${countActive(tiles)} of ${plural(countDue(tiles), unit)} with tasks due. The current ${unit} is outlined.`;

/** A column per month with a square per week, and underneath, how many of its weeks had any task done. */
export function WeekHeatmap({ title, periods, today }: PeriodHeatmapProps) {
  const now = parseDate(today);
  // Weeks are counted back from today, so each is placed by the day 7, 14, ... days ago.
  const weeks = latest(periods, VISIBLE_WEEKS).map((tile, i, { length }) => {
    const ago = length - 1 - i;
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - ago * 7,
    );
    return { tile, date, isNow: ago === 0, row: Math.ceil(date.getDate() / 7) };
  });

  const months: (typeof weeks)[] = [];
  for (const week of weeks) {
    const month = months.at(-1);
    if (month?.[0].date.getMonth() === week.date.getMonth()) month.push(week);
    else months.push([week]);
  }

  return (
    <div
      className="week-map"
      role="img"
      aria-label={label(
        title,
        weeks.map(({ tile }) => tile),
        'week',
      )}
    >
      <span />
      {WEEK_ROWS.map((row) => (
        <span key={row} className="week-map__label">
          Wk {row}
        </span>
      ))}
      <span />

      {/* The grid fills column by column: a month's name, its 5 rows, then its count. */}
      {months.flatMap((month) => {
        const { date } = month[0];
        const key = `${date.getFullYear()}-${date.getMonth()}`;
        const tiles = month.map(({ tile }) => tile);
        const due = countDue(tiles);

        return [
          <span key={key} className="week-map__month">
            {shortMonth(date)}
          </span>,
          ...WEEK_ROWS.map((row) => {
            const week = month.find((other) => other.row === row);
            return week ? (
              <span
                key={`${key}-${row}`}
                className={`week ${shadeClass(week.tile)}${week.isNow ? ' cell--today' : ''}`}
                title={`${week.isNow ? 'This week' : `Week of ${shortMonth(week.date)} ${week.date.getDate()}`}: ${describe(week.tile)}`}
              />
            ) : (
              <span key={`${key}-${row}`} className="week week--none" />
            );
          }),
          <span key={`${key}-count`} className="week-map__count">
            {due > 0 ? `${countActive(tiles)}/${due}` : '–'}
          </span>,
        ];
      })}
    </div>
  );
}

/** The last 12 months, 6 across. */
export function MonthHeatmap({ title, periods, today }: PeriodHeatmapProps) {
  const now = parseDate(today);
  const tiles = latest(periods, VISIBLE_MONTHS);

  return (
    <div
      className="month-map"
      role="img"
      aria-label={label(title, tiles, 'month')}
    >
      {tiles.map((tile, i) => {
        const ago = tiles.length - 1 - i;
        const date = new Date(now.getFullYear(), now.getMonth() - ago, 1);
        const isNow = ago === 0;
        // January also shows the year, e.g. "Jan 26".
        const year =
          date.getMonth() === 0
            ? ` ${String(date.getFullYear()).slice(-2)}`
            : '';
        return (
          <span key={ago} className={`month${isNow ? ' month--now' : ''}`}>
            <span
              className={`month__tile ${shadeClass(tile)}${isNow ? ' cell--today' : ''}`}
              title={`${shortMonth(date)} ${date.getFullYear()}: ${describe(tile)}`}
            />
            <span className="month__label">
              {shortMonth(date)}
              {year}
            </span>
          </span>
        );
      })}
    </div>
  );
}
