import { ChevronIcon } from '../components/icons';
import '../styles/heatmaps.css';

/* Static markup with hardcoded sample data. Shows the Body pillar selected,
   with the first task's map open. Last 13 weeks, oldest day first, ending
   Sat Oct 17. The first day is a Sunday so the columns line up as weeks. */

// Pillar levels per day: 0 = missed, 1–4 = how much got done.
const BODY_LEVELS =
  '0044110430003020002030004100300400220000000404004001200030010003000040330343412134131433242';

// Task days: 1 = done, 0 = not done.
const TASKS = [
  {
    name: 'Morning run',
    cadence: 'Daily',
    rate: '88% of days',
    done: 80,
    open: true,
    days: '1111111101011111101111111111110111111111111110101111010101100111111111111111111111111111111',
  },
  {
    name: 'Drink 2 L of water',
    cadence: 'Daily',
    rate: '37% of days',
    done: 34,
    open: false,
    days: '0111100000001001000001010000001000010000100001010101111100011110011000010010000100000111111',
  },
  {
    name: 'Strength training',
    cadence: 'Weekly',
    rate: '38% of weeks',
    done: 9,
    open: false,
    days: '0000010001000000000000000000000000010000000000000000000000111110000000000100000000000000000',
  },
];

// Month labels, by the week column they start in.
const MONTHS = [
  { col: 1, label: 'Jul' },
  { col: 3, label: 'Aug' },
  { col: 8, label: 'Sep' },
  { col: 12, label: 'Oct' },
];

function DayLabels() {
  return (
    <div className="map__days" aria-hidden="true">
      <span />
      <span>M</span>
      <span />
      <span>W</span>
      <span />
      <span>F</span>
      <span />
    </div>
  );
}

export default function Heatmaps() {
  const levels = BODY_LEVELS.split('');

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">Last 13 weeks</span>
          <h1 className="page-head__title">Heatmaps</h1>
        </div>
      </header>

      <div className="segmented" role="tablist" aria-label="Pillars">
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-body"
          aria-controls="pillar-panel"
          aria-selected="true"
        >
          Body
        </button>
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-mind"
          aria-controls="pillar-panel"
          aria-selected="false"
          tabIndex={-1}
        >
          Mind
        </button>
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-craft"
          aria-controls="pillar-panel"
          aria-selected="false"
          tabIndex={-1}
        >
          Craft
        </button>
      </div>

      <div
        id="pillar-panel"
        role="tabpanel"
        aria-labelledby="tab-body"
        className="stack"
      >
        <article
          className="card card--lg pillar-card"
          aria-labelledby="pillar-title"
        >
          <h2 className="visually-hidden" id="pillar-title">
            Body heatmap
          </h2>
          <dl className="stats">
            <div className="stat">
              <dt>Current streak</dt>
              <dd>18 days</dd>
            </div>
            <div className="stat">
              <dt>Longest</dt>
              <dd>26 days</dd>
            </div>
          </dl>

          <div
            className="map"
            role="img"
            aria-label="Body heatmap, last 13 weeks. Current streak 18 days, longest 26 days, 45 of 91 days counted. Today is outlined."
          >
            <div className="map__months" aria-hidden="true">
              {MONTHS.map((m) => (
                <span key={m.label} style={{ gridColumn: m.col }}>
                  {m.label}
                </span>
              ))}
            </div>
            <DayLabels />
            <div className="map__cells">
              {levels.map((lv, i) => (
                <span
                  key={i}
                  className={
                    'cell' +
                    (lv !== '0' ? ` cell--${lv}` : '') +
                    (i === levels.length - 1 ? ' cell--today' : '')
                  }
                />
              ))}
            </div>
          </div>

          <div className="map-foot">
            <span>A day counts when every daily Body task is done.</span>
            <span className="legend" aria-hidden="true">
              Less
              <span
                className="legend__swatch"
                style={{ background: 'var(--heat-0)' }}
              />
              <span
                className="legend__swatch"
                style={{ background: 'var(--heat-1)' }}
              />
              <span
                className="legend__swatch"
                style={{ background: 'var(--heat-2)' }}
              />
              <span
                className="legend__swatch"
                style={{ background: 'var(--heat-3)' }}
              />
              <span
                className="legend__swatch"
                style={{ background: 'var(--heat-4)' }}
              />
              More
            </span>
          </div>
        </article>

        <section className="section" aria-labelledby="tasks-title">
          <h2 className="section-title" id="tasks-title">
            Body tasks
          </h2>
          <ul className="task-group">
            {TASKS.map((t, i) => {
              const days = t.days.split('');
              const panelId = `task-map-${i}`;
              const pct = parseInt(t.rate, 10);
              return (
                <li key={t.name}>
                  <button
                    className="task-row"
                    type="button"
                    aria-expanded={t.open}
                    aria-controls={panelId}
                  >
                    <span className="task-row__body">
                      <span className="task-row__top">
                        <span className="task-row__name">{t.name}</span>
                        <span className="task-row__rate">{t.rate}</span>
                      </span>
                      <span className="task-row__bottom">
                        <span>{t.cadence}</span>
                        <span className="rate-bar" aria-hidden="true">
                          <span
                            className="rate-bar__fill"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                      </span>
                    </span>
                    <ChevronIcon className="collapse__chevron" />
                  </button>

                  <div className="task-panel" id={panelId} hidden={!t.open}>
                    <div
                      className="map map--sm"
                      role="img"
                      aria-label={`${t.name} heatmap, last 13 weeks, done on ${t.done} of 91 days. Today is outlined.`}
                    >
                      <DayLabels />
                      <div className="map__cells">
                        {days.map((d, j) => (
                          <span
                            key={j}
                            className={
                              'cell' +
                              (d === '1' ? ' cell--done' : '') +
                              (j === days.length - 1 ? ' cell--today' : '')
                            }
                          />
                        ))}
                      </div>
                    </div>
                    <div className="task-key">
                      <span className="task-key__item">
                        <span className="task-key__swatch" />
                        Done
                      </span>
                      <span className="task-key__item">
                        <span className="task-key__swatch task-key__swatch--missed" />
                        Not done
                      </span>
                      <span>
                        {t.cadence === 'Weekly'
                          ? 'Days you did it'
                          : 'Today is outlined'}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
