import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import ActionHeatmapCard from '../components/ActionHeatmapCard';
import {
  MonthHeatmap,
  VISIBLE_MONTHS,
  VISIBLE_WEEKS,
  WeekHeatmap,
} from '../components/PeriodHeatmap';
import PillarHeatmap, { HeatmapLegend } from '../components/PillarHeatmap';
import Tabs from '../components/Tabs';
import {
  getDueStreaks,
  getPeriodStarts,
  getStreaks,
  PERIODS,
  type ActionHeatmap,
  type HeatmapCell,
  type PeriodTile,
} from '../lib/heatmaps';
import {
  fetchPillarHeatmap,
  getActionCompletions,
  getActions,
  getActiveGoalId,
  getPillarPeriods,
  getPillarsData,
  getTimezone,
  type Frequency,
} from '../lib/database';
import { todayIn } from '../lib/dates';
import { plural } from '../lib/text';
import '../styles/heatmaps.css';

/** Weeks in the day-by-day heatmap of a pillar with daily tasks. */
const DAILY_WEEKS = 13;

const RANGES: Record<Frequency, string> = {
  daily: `Last ${DAILY_WEEKS} weeks`,
  weekly: `Last ${VISIBLE_WEEKS} weeks`,
  monthly: `Last ${VISIBLE_MONTHS} months`,
};

interface PillarProgress {
  id: string;
  title: string;
  cells: HeatmapCell[];
  frequency: Frequency;
  /** Progress per day, week or month, by frequency. What the pillar's streak counts. */
  periods: PeriodTile[];
  actions: ActionHeatmap[];
}

type HeatmapsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'no-goal' }
  | { status: 'no-pillars' }
  | { status: 'ready'; pillars: PillarProgress[] };

/** Fetch the goal's started actions and their completions, and build one heatmap per action. */
async function loadActionHeatmaps(
  userId: string,
  goalId: string,
): Promise<ActionHeatmap[]> {
  const [timezone, goalActions] = await Promise.all([
    getTimezone(userId),
    getActions(goalId),
  ]);
  const today = todayIn(timezone);
  const actions = goalActions.filter((action) => action.start_date <= today);
  const completions = await getActionCompletions(actions.map(({ id }) => id));
  const completed = new Set(
    completions.map((c) => `${c.action_id} ${c.period_start}`),
  );

  return actions.map(({ id, pillar_id, title, frequency, start_date }) => {
    const periods = getPeriodStarts(start_date, frequency, today).map(
      (startDate) => ({
        startDate,
        completed: completed.has(`${id} ${startDate}`),
      }),
    );
    const streaks = getStreaks(
      periods.map((period) => period.completed),
      true,
    );
    return { id, pillarId: pillar_id, title, frequency, periods, streaks };
  });
}

/** A pillar's heatmap by day, week or month, whichever its most frequent task repeats by. */
function PillarMap({ pillar }: { pillar: PillarProgress }) {
  const { title, cells, frequency, periods } = pillar;
  const lastCell = cells.at(-1);

  if (!lastCell) {
    return <p className="heatmaps-empty">No progress is available yet.</p>;
  }
  if (frequency === 'daily') {
    return <PillarHeatmap title={title} cells={cells} weeks={DAILY_WEEKS} />;
  }
  const Heatmap = frequency === 'weekly' ? WeekHeatmap : MonthHeatmap;
  return <Heatmap title={title} periods={periods} today={lastCell.date} />;
}

export default function Heatmaps() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const authLoading = session === undefined;
  const [state, setState] = useState<HeatmapsState>({ status: 'loading' });
  const [selectedPillarId, setSelectedPillarId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadHeatmaps() {
      if (authLoading) {
        setState({ status: 'loading' });
        return;
      }

      if (!userId) {
        setState({ status: 'no-goal' });
        return;
      }

      setState({ status: 'loading' });

      try {
        const goalId = await getActiveGoalId(userId);
        if (!goalId) {
          if (!cancelled) setState({ status: 'no-goal' });
          return;
        }

        const pillars = await getPillarsData(goalId);
        if (pillars.length === 0) {
          if (!cancelled) setState({ status: 'no-pillars' });
          return;
        }

        // Fetch pillar history and action histories together.
        const [pillarHistory, actionHistory] = await Promise.all([
          Promise.all(
            pillars.map(async ({ id, title }) => {
              const [cells, periods] = await Promise.all([
                fetchPillarHeatmap(id),
                getPillarPeriods(id),
              ]);
              return { id, title, cells, ...periods };
            }),
          ),
          loadActionHeatmaps(userId, goalId),
        ]);
        const progress = pillarHistory.map((pillar) => ({
          ...pillar,
          actions: actionHistory.filter(
            (action) => action.pillarId === pillar.id,
          ),
        }));

        if (!cancelled) setState({ status: 'ready', pillars: progress });
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              error instanceof Error
                ? error.message
                : 'Could not load your heatmaps. Please try again.',
          });
        }
      }
    }

    void loadHeatmaps();
    return () => {
      // Ignore results from this request if the user changes or the page unmounts.
      cancelled = true;
    };
  }, [authLoading, userId]);

  const selectedPillar =
    state.status === 'ready'
      ? (state.pillars.find((pillar) => pillar.id === selectedPillarId) ??
        state.pillars[0])
      : undefined;
  const streaks = selectedPillar
    ? getDueStreaks(selectedPillar.periods)
    : { current: 0, longest: 0 };
  const frequency = selectedPillar?.frequency ?? 'daily';
  const { unit } = PERIODS[frequency];

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">{RANGES[frequency]}</span>
          <h1 className="page-head__title">Heatmaps</h1>
        </div>
      </header>

      {state.status === 'loading' && (
        <p role="status">Loading your heatmaps…</p>
      )}

      {state.status === 'error' && (
        <div className="card card--pad" role="alert">
          Could not load your heatmaps: {state.message}
        </div>
      )}

      {state.status === 'no-goal' && (
        <div className="card card--pad">
          No active goal yet. Select an active goal to view its progress.
        </div>
      )}

      {state.status === 'no-pillars' && (
        <div className="card card--pad">
          Your active goal has no pillars to show yet.
        </div>
      )}

      {state.status === 'ready' && selectedPillar && (
        <>
          <Tabs
            label="Pillars"
            tabs={state.pillars}
            selectedId={selectedPillar.id}
            onSelect={setSelectedPillarId}
            panelId="pillar-panel"
          />

          <div
            id="pillar-panel"
            role="tabpanel"
            aria-labelledby={`tab-${selectedPillar.id}`}
            className="stack"
          >
            <article
              className="card card--lg heat-card"
              aria-labelledby="pillar-title"
            >
              <h2 className="visually-hidden" id="pillar-title">
                {selectedPillar.title} heatmap
              </h2>
              <dl className="stats">
                <div className="stat">
                  <dt>Current streak</dt>
                  <dd>{plural(streaks.current, unit)}</dd>
                </div>
                <div className="stat">
                  <dt>Longest</dt>
                  <dd>{plural(streaks.longest, unit)}</dd>
                </div>
              </dl>

              <PillarMap pillar={selectedPillar} />

              <div className="map-foot">
                <HeatmapLegend />
              </div>
            </article>

            <section
              className="section actions"
              aria-labelledby="actions-title"
            >
              <h2 className="section-title" id="actions-title">
                {selectedPillar.title} actions
              </h2>
              {selectedPillar.actions.length > 0 ? (
                selectedPillar.actions.map((action) => (
                  <ActionHeatmapCard key={action.id} action={action} />
                ))
              ) : (
                <p className="heatmaps-empty">
                  No actions are assigned to this pillar yet.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
