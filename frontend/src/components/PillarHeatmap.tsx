import type { CSSProperties } from 'react';
import type { HeatmapCell, Level } from '../lib/heatmaps';
import '../styles/heatmaps.css';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const WEEKDAY_LABELS: Record<number, string> = { 1: 'M', 3: 'W', 5: 'F' }; // 0 = Sunday
const LEVELS: Level[] = [0, 1, 2, 3, 4];

/** Parse 'YYYY-MM-DD' as a local date (new Date('YYYY-MM-DD') would be UTC and can shift the day). */
function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function describe(cell: HeatmapCell): string {
  const when = parseDate(cell.date).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return cell.expected === 0
    ? `${when}: no tasks`
    : `${when}: ${cell.count} of ${cell.expected} tasks done`;
}

interface Placed {
  cell: HeatmapCell;
  week: number; // grid column (0-based, after trimming)
  dow: number; // grid row, 0 = Sunday
}

/** Put each cell in a (week, weekday) slot, then keep only the last `maxWeeks` weeks. */
function place(
  cells: HeatmapCell[],
  maxWeeks: number,
): { placed: Placed[]; weeks: number } {
  if (cells.length === 0) return { placed: [], weeks: 0 };

  // If the first day isn't a Sunday, start the first column part-way down.
  const lead = parseDate(cells[0].date).getDay();
  const all = cells.map((cell, i) => ({
    cell,
    week: Math.floor((i + lead) / 7),
    dow: (i + lead) % 7,
  }));

  const totalWeeks = all[all.length - 1].week + 1;
  const skip = Math.max(0, totalWeeks - maxWeeks);
  const placed = all
    .filter((p) => p.week >= skip)
    .map((p) => ({ ...p, week: p.week - skip }));
  return { placed, weeks: totalWeeks - skip };
}

/** A month label sits above the first column in which that month appears. */
function monthLabels(placed: Placed[]): { week: number; label: string }[] {
  const labels: { week: number; label: string }[] = [];
  let prevMonth = -1;
  let prevWeek = -1;
  for (const p of placed) {
    if (p.week === prevWeek) continue; // only look at the first cell of each column
    prevWeek = p.week;
    const month = parseDate(p.cell.date).getMonth();
    if (month !== prevMonth)
      labels.push({ week: p.week, label: MONTHS[month] });
    prevMonth = month;
  }
  // Drop a cramped first label (e.g. a month with only one column visible).
  if (labels.length > 1 && labels[1].week - labels[0].week < 3) labels.shift();
  return labels;
}

export interface PillarHeatmapProps {
  /** Cells from fetchPillarHeatmap(), ordered by date, one per day. */
  cells: HeatmapCell[];
  /** 'YYYY-MM-DD' to outline as today. Defaults to the last cell (the function ends on today). */
  today?: string;
  /** Number of week columns to show. Default 13. */
  maxWeeks?: number;
  /** Accessible name for the whole grid. */
  label?: string;
}

export default function PillarHeatmap({
  cells,
  today,
  maxWeeks = 13,
  label = 'Daily progress heatmap',
}: PillarHeatmapProps) {
  const { placed, weeks } = place(cells, maxWeeks);
  // The page owns empty-state messaging; there is no grid to render without cells.
  if (placed.length === 0) return null;

  const todayIso = today ?? cells[cells.length - 1].date;
  const months = monthLabels(placed);

  return (
    <div className="ph" role="group" aria-label={label}>
      {/* Reserve the first row and column for month and weekday labels. */}
      <div className="ph-grid" style={{ '--ph-weeks': weeks } as CSSProperties}>
        {months.map((m) => (
          <span
            key={m.week}
            className="ph-month"
            style={{ gridRow: 1, gridColumn: `${m.week + 2} / span 3` }}
            aria-hidden="true"
          >
            {m.label}
          </span>
        ))}

        {Object.entries(WEEKDAY_LABELS).map(([dow, text]) => (
          <span
            key={dow}
            className="ph-weekday"
            style={{ gridRow: Number(dow) + 2, gridColumn: 1 }}
            aria-hidden="true"
          >
            {text}
          </span>
        ))}

        {placed.map(({ cell, week, dow }) => {
          const text = describe(cell);
          return (
            <div
              key={cell.date}
              role="img"
              aria-label={text}
              title={text}
              className={`ph-cell ph-l${cell.level}${cell.date === todayIso ? ' ph-today' : ''}`}
              style={{ gridRow: dow + 2, gridColumn: week + 2 }}
            />
          );
        })}
      </div>

      <div className="ph-legend" aria-hidden="true">
        <span>Less</span>
        {LEVELS.map((l) => (
          <span key={l} className={`ph-swatch ph-l${l}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
