import { cellClass, type HeatmapCell, type Level } from '../lib/heatmaps';
import { formatDate, parseDate, shortMonth } from '../lib/dates';
import '../styles/heatmaps.css';

const WEEKDAY_LABELS = ['', 'M', '', 'W', '', 'F', '']; // Sunday to Saturday
const LEVELS: Level[] = [0, 1, 2, 3, 4];

const weekday = (cell: HeatmapCell) => parseDate(cell.date).getDay(); // 0 = Sunday

/** Month names, each above the first column (week) that starts in that month. */
function monthLabels(cells: HeatmapCell[]) {
  const labels = cells
    .filter((cell, i) => i === 0 || weekday(cell) === 0) // the first cell of each column
    .map((cell, i) => ({
      column: i + 1,
      month: shortMonth(parseDate(cell.date)),
    }))
    .filter(({ month }, i, columns) => month !== columns[i - 1]?.month);
  // Drop the first label if its month has only one column: it would run into the next label.
  return labels[1]?.column === 2 ? labels.slice(1) : labels;
}

interface PillarHeatmapProps {
  title: string;
  /** At least one cell, one per day, oldest first and ending today. */
  cells: HeatmapCell[];
  /** Number of week columns to show. */
  weeks: number;
}

export default function PillarHeatmap({
  title,
  cells,
  weeks,
}: PillarHeatmapProps) {
  // The last column is this week, filled up to today.
  const daysThisWeek = weekday(cells[cells.length - 1]) + 1;
  const visible = cells.slice(-(7 * (weeks - 1) + daysThisWeek));
  const counted = visible.filter((cell) => cell.counted).length;

  return (
    <div
      className="map"
      role="img"
      aria-label={`${title} heatmap, last ${weeks} weeks: ${counted} of ${visible.length} days counted. Today is outlined.`}
    >
      <div className="map__months">
        {monthLabels(visible).map(({ column, month }) => (
          <span key={column} style={{ gridColumn: column }}>
            {month}
          </span>
        ))}
      </div>

      <div className="map__days">
        {WEEKDAY_LABELS.map((text, day) => (
          <span key={day}>{text}</span>
        ))}
      </div>

      {/* Cells fill the grid column by column; only the first needs placing on its weekday. */}
      <div className="map__cells">
        {visible.map((cell, i) => (
          <span
            key={cell.date}
            title={`${formatDate(cell.date)}: ${cell.expected === 0 ? 'no tasks' : `${cell.count} of ${cell.expected} tasks done`}`}
            className={cellClass(cell, i === visible.length - 1)}
            style={i === 0 ? { gridRow: weekday(cell) + 1 } : undefined}
          />
        ))}
      </div>
    </div>
  );
}

/** The colour key shown under the heatmap: "None due" and "Less … More". */
export function HeatmapLegend() {
  return (
    <span className="legend" aria-hidden="true">
      <span className="cell cell--none-due legend__swatch" />
      <span className="legend__none-due">None due</span>
      Less
      {LEVELS.map((level) => (
        <span key={level} className={`cell cell--${level} legend__swatch`} />
      ))}
      More
    </span>
  );
}
