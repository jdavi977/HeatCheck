import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import PillarHeatmap from '../components/PillarHeatmap';
import {
  fetchPillarHeatmap,
  getActiveGoalId,
  getPillarsData,
  type HeatmapCell,
} from '../lib/database';
import { supabase } from '../lib/supabase';
import '../styles/heatmaps.css';

const VISIBLE_WEEKS = 13;

interface PillarProgress {
  id: string;
  title: string;
  cells: HeatmapCell[];
}

type HeatmapsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'no-goal' }
  | { status: 'no-pillars' }
  | { status: 'ready'; pillars: PillarProgress[] };

function getStreaks(cells: HeatmapCell[]) {
  let current = 0;
  for (let i = cells.length - 1; i >= 0 && cells[i].complete; i--) {
    current += 1;
  }

  let longest = 0;
  let run = 0;
  for (const cell of cells) {
    run = cell.complete ? run + 1 : 0;
    longest = Math.max(longest, run);
  }

  return { current, longest };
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

        // Fetch full history for accurate streak summaries; the chart itself shows 13 weeks.
        const progress = await Promise.all(
          pillars.map(async ({ id, title }) => ({
            id,
            title,
            cells: await fetchPillarHeatmap(supabase, id),
          })),
        );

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
                <p className="heatmaps-empty">
                  No daily progress is available yet.
                </p>
              )}

              <div className="map-foot">
                <span>A day counts when every expected task is complete.</span>
              </div>
            </article>
          </div>
        </>
      )}
    </>
  );
}
