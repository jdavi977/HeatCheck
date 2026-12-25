import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import PillarHeatmap from '../components/PillarHeatmap';
import {
  buildGoalActionHeatmaps,
  getActionPeriods,
  getCurrentStreak,
  type ActionHeatmap,
  type HeatmapCell,
} from '../lib/heatmaps';
import {
  fetchPillarHeatmap,
  getActionCompletions,
  getActionMetadata,
  getActiveGoalId,
  getPillarsData,
  getTimezone,
  getTodayActions,
} from '../lib/database';
import { formatDate, todayIn } from '../lib/dates';
import { supabase } from '../lib/supabase';
import '../styles/heatmaps.css';

const VISIBLE_WEEKS = 13;
const VISIBLE_PERIODS = 13;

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
 * is today: until it is complete the day is still in progress, so the current streak runs to
 * yesterday instead of dropping to 0 every morning.
 */
function getStreaks(cells: HeatmapCell[]) {
  const today = cells.at(-1);
  const due = cells.filter((cell) => cell.expected > 0);
  const settled =
    today && due.at(-1) === today && !today.complete ? due.slice(0, -1) : due;
  const current = getCurrentStreak(settled.map((cell) => cell.complete));

  let longest = 0;
  let run = 0;
  for (const cell of due) {
    run = cell.complete ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  return { current, longest };
}

function describeActionPeriod(
  action: ActionHeatmap,
  periodStart: string,
  completed: boolean,
) {
  return `${formatDate(periodStart)}: ${action.frequency} period ${completed ? 'completed' : 'missed'}`;
}

/** Fetch the goal's actions and their recent completions, and build one heatmap per action. */
async function loadActionHeatmaps(
  userId: string,
  goalId: string,
): Promise<ActionHeatmap[]> {
  const [timezone, actions] = await Promise.all([
    getTimezone(userId),
    getTodayActions(goalId),
  ]);
  if (actions.length === 0) return [];

  const actionIds = actions.map((action) => action.id);
  const metadata = await getActionMetadata(actionIds);
  const metadataById = new Map(metadata.map((action) => [action.id, action]));
  const periodsByAction = getActionPeriods(
    actions,
    metadataById,
    VISIBLE_PERIODS,
  );

  const earliestPeriod = [...periodsByAction.values()].flat().sort()[0];
  const completions = earliestPeriod
    ? await getActionCompletions(actionIds, earliestPeriod, todayIn(timezone))
    : [];

  return buildGoalActionHeatmaps({
    actions,
    metadataById,
    periodsByAction,
    completions,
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
              cells: await fetchPillarHeatmap(supabase, id),
            })),
          ),
          loadActionHeatmaps(userId, goalId),
        ]);
        const actionsByPillar = new Map<string, ActionHeatmap[]>();
        for (const action of actionHistory) {
          const actions = actionsByPillar.get(action.pillarId) ?? [];
          actions.push(action);
          actionsByPillar.set(action.pillarId, actions);
        }
        const progress = pillarHistory.map((pillar) => ({
          ...pillar,
          actions: actionsByPillar.get(pillar.id) ?? [],
        }));

        if (!cancelled) {
          setState({ status: 'ready', pillars: progress });
          setSelectedPillarId((current) =>
            progress.some((pillar) => pillar.id === current)
              ? current
              : progress[0].id,
          );
        }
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
    ? getStreaks(selectedPillar.cells)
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
          <div
            className="segmented heatmaps-tabs"
            role="tablist"
            aria-label="Pillars"
          >
            {state.pillars.map((pillar, index) => {
              const selected = pillar.id === selectedPillar.id;
              const tabId = `pillar-tab-${pillar.id}`;

              return (
                <button
                  key={pillar.id}
                  className="segmented__tab"
                  type="button"
                  role="tab"
                  id={tabId}
                  aria-controls="pillar-panel"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setSelectedPillarId(pillar.id)}
                  onKeyDown={(event) => {
                    let nextIndex: number;
                    if (event.key === 'ArrowRight') {
                      nextIndex = (index + 1) % state.pillars.length;
                    } else if (event.key === 'ArrowLeft') {
                      nextIndex =
                        (index - 1 + state.pillars.length) %
                        state.pillars.length;
                    } else if (event.key === 'Home') {
                      nextIndex = 0;
                    } else if (event.key === 'End') {
                      nextIndex = state.pillars.length - 1;
                    } else {
                      return;
                    }

                    event.preventDefault();
                    const nextPillar = state.pillars[nextIndex];
                    setSelectedPillarId(nextPillar.id);
                    document
                      .getElementById(`pillar-tab-${nextPillar.id}`)
                      ?.focus();
                  }}
                >
                  {pillar.title}
                </button>
              );
            })}
          </div>

          <div
            id="pillar-panel"
            role="tabpanel"
            aria-labelledby={`pillar-tab-${selectedPillar.id}`}
            className="stack"
          >
            <article
              className="card card--lg pillar-card"
              aria-labelledby="pillar-title"
            >
              <h2 className="visually-hidden" id="pillar-title">
                {selectedPillar.title} heatmap
              </h2>
              <dl className="stats">
                <div className="stat">
                  <dt>Current streak</dt>
                  <dd>{streaks.current} days</dd>
                </div>
                <div className="stat">
                  <dt>Longest streak</dt>
                  <dd>{streaks.longest} days</dd>
                </div>
              </dl>

              {selectedPillar.cells.length > 0 ? (
                <PillarHeatmap
                  cells={selectedPillar.cells}
                  maxWeeks={VISIBLE_WEEKS}
                  label={`${selectedPillar.title} heatmap, last ${VISIBLE_WEEKS} weeks`}
                />
              ) : (
                <p className="heatmaps-empty">No progress is available yet.</p>
              )}

              <div className="map-foot">
                <span>
                  A day counts when every task due that day is complete. Weekly
                  and monthly tasks are due on the last day of their period.
                </span>
              </div>
            </article>

            <section
              className="section action-heatmaps"
              aria-labelledby="actions-title"
            >
              <h2 className="section-title" id="actions-title">
                Actions
              </h2>
              {selectedPillar.actions.length > 0 ? (
                selectedPillar.actions.map((action) => (
                  <article
                    className="card card--lg action-heatmap"
                    key={action.id}
                    aria-labelledby={`action-${action.id}`}
                  >
                    <div className="action-heatmap__heading">
                      <h3
                        className="action-heatmap__title"
                        id={`action-${action.id}`}
                      >
                        {action.title}
                      </h3>
                      <span className="action-heatmap__frequency">
                        {action.frequency}
                      </span>
                    </div>
                    <span className="action-heatmap__streak">
                      Current streak:{' '}
                      {action.currentStreak === VISIBLE_PERIODS &&
                      action.periods.length === VISIBLE_PERIODS
                        ? `${VISIBLE_PERIODS}+`
                        : action.currentStreak}{' '}
                      periods
                    </span>
                    {action.periods.length > 0 ? (
                      <div
                        className="action-periods"
                        role="group"
                        aria-label={`${action.title}, latest ${action.periods.length} due periods`}
                      >
                        {action.periods.map((period) => {
                          const description = describeActionPeriod(
                            action,
                            period.startDate,
                            period.completed,
                          );
                          return (
                            <span
                              className={`action-period${period.completed ? ' action-period--done' : ' action-period--missed'}`}
                              key={period.startDate}
                              role="img"
                              aria-label={description}
                              title={description}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <p className="heatmaps-empty">
                        No periods have come due yet.
                      </p>
                    )}
                  </article>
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
