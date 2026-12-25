import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import ActionHeatmapCard from '../components/ActionHeatmapCard';
import PillarHeatmap, { HeatmapLegend } from '../components/PillarHeatmap';
import Tabs from '../components/Tabs';
import {
  getPeriodStarts,
  getStreaks,
  type ActionHeatmap,
  type HeatmapCell,
} from '../lib/heatmaps';
import {
  fetchPillarHeatmap,
  getActionCompletions,
  getActions,
  getActiveGoalId,
  getPillarsData,
  getTimezone,
} from '../lib/database';
import { todayIn } from '../lib/dates';
import { plural } from '../lib/text';
import '../styles/heatmaps.css';

const VISIBLE_WEEKS = 13;

interface PillarProgress {
  id: string;
  title: string;
  cells: HeatmapCell[];
  actions: ActionHeatmap[];
}

type HeatmapsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'no-goal' }
  | { status: 'no-pillars' }
  | { status: 'ready'; pillars: PillarProgress[] };

/**
 * Streaks in days. A day with no tasks due (before any action started, between weekly or monthly
 * deadlines, or after every action was removed) neither counts nor breaks a streak. The last cell
 * is today, which is still in progress.
 */
function getDayStreaks(cells: HeatmapCell[]) {
  const due = cells.filter((cell) => cell.expected > 0);
  return getStreaks(
    due.map((cell) => cell.complete),
    due.at(-1) === cells.at(-1),
  );
}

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
            pillars.map(async ({ id, title }) => ({
              id,
              title,
              cells: await fetchPillarHeatmap(id),
            })),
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
    ? getDayStreaks(selectedPillar.cells)
    : { current: 0, longest: 0 };

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">Last {VISIBLE_WEEKS} weeks</span>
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
                  <dd>{plural(streaks.current, 'day')}</dd>
                </div>
                <div className="stat">
                  <dt>Longest</dt>
                  <dd>{plural(streaks.longest, 'day')}</dd>
                </div>
              </dl>

              {selectedPillar.cells.length > 0 ? (
                <PillarHeatmap
                  title={selectedPillar.title}
                  cells={selectedPillar.cells}
                  weeks={VISIBLE_WEEKS}
                />
              ) : (
                <p className="heatmaps-empty">No progress is available yet.</p>
              )}

              <div className="map-foot">
                <span>
                  A day counts when every {selectedPillar.title} task due that
                  day is done.
                </span>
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
