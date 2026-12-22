import { useEffect, useState } from 'react';
import PillarHeatmap from '../components/PillarHeatmap';
import { useAuth } from '../auth/AuthContext';
import {
  fetchPillarHeatmap,
  getActiveGoalId,
  getPillarsData,
  type HeatmapCell,
} from '../lib/database';
import { supabase } from '../lib/supabase';

// Match the chart's default visible range so we do not fetch unused history.
const HEATMAP_WEEKS = 13;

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

export default function Heatmaps() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const authLoading = session === undefined;
  const [state, setState] = useState<HeatmapsState>({ status: 'loading' });

  useEffect(() => {
    // Ignore results from this request if the user changes or the page unmounts.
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

        // Each pillar's RPC is independent once the active goal's pillars are known.
        const progress = await Promise.all(
          pillars.map(async ({ id, title }) => ({
            id,
            title,
            cells: await fetchPillarHeatmap(supabase, id, HEATMAP_WEEKS),
          })),
        );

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
      cancelled = true;
    };
  }, [authLoading, userId]);

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <h1 className="page-head__title">Progress</h1>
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

      {state.status === 'ready' &&
        state.pillars.map((pillar) => (
          <section
            className="section"
            key={pillar.id}
            aria-labelledby={`pillar-${pillar.id}`}
          >
            <h2 className="section-title" id={`pillar-${pillar.id}`}>
              {pillar.title}
            </h2>
            <div className="card card--lg card--pad">
              {pillar.cells.length > 0 ? (
                <PillarHeatmap
                  cells={pillar.cells}
                  label={`${pillar.title} daily progress`}
                />
              ) : (
                <p>No daily progress is available yet.</p>
              )}
            </div>
          </section>
        ))}
    </>
  );
}
