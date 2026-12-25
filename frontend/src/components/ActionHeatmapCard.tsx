import type { Frequency } from '../lib/database';
import { formatDate } from '../lib/dates';
import type { ActionHeatmap } from '../lib/heatmaps';
import { capitalize, plural } from '../lib/text';
import { FlameIcon } from './icons';
import '../styles/heatmaps.css';

/** What one square stands for, and how many fill the card's single row. */
const PERIODS: Record<Frequency, { unit: string; visible: number }> = {
  daily: { unit: 'day', visible: 14 },
  weekly: { unit: 'week', visible: 14 },
  monthly: { unit: 'month', visible: 7 },
};

/** One action's streaks and its latest periods, ending with the current one (outlined). */
export default function ActionHeatmapCard({
  action,
}: {
  action: ActionHeatmap;
}) {
  const { title, frequency, streaks } = action;
  const { unit, visible } = PERIODS[frequency];
  const periods = action.periods.slice(-visible);
  const doneCount = periods.filter((period) => period.completed).length;
  const donePercent = Math.round((doneCount / periods.length) * 100);
  const range = periods.length === 1 ? unit : plural(periods.length, unit);

  return (
    <article className="card action" aria-labelledby={`action-${action.id}`}>
      <div className="action__top">
        <h3 className="action__name" id={`action-${action.id}`}>
          {title}
        </h3>
        <span className="action__cadence">{capitalize(frequency)}</span>
      </div>
      <p className="action__streak">
        <FlameIcon />
        <span>
          Current streak: <strong>{streaks.current}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>Longest {plural(streaks.longest, unit)}</span>
      </p>
      <div
        className={`periods${frequency === 'monthly' ? ' periods--monthly' : ''}`}
        role="img"
        aria-label={`${title}, ${frequency}. Current streak ${plural(streaks.current, unit)}. Done in ${doneCount} of the last ${range}. The current ${unit} is outlined.`}
      >
        {periods.map(({ startDate, completed }, index) => {
          const isNow = index === periods.length - 1;
          const status = completed ? 'done' : isNow ? 'not done yet' : 'missed';
          return (
            <span
              key={startDate}
              className={`period${completed ? ' period--done' : ''}${isNow ? ' period--now' : ''}`}
              title={`${formatDate(startDate)}: ${status}`}
            />
          );
        })}
      </div>
      <div className="action__foot">
        <span>Last {range}</span>
        <span>
          Done {donePercent}% of {unit}s
        </span>
      </div>
    </article>
  );
}
