import { Link } from 'react-router';
import {
  ChevronIcon,
  FlagIcon,
  FlameIcon,
  HistoryIcon,
  LogoutIcon,
  PencilIcon,
  TargetIcon,
} from '../components/icons';
import StartGoal from '../components/StartGoal';
import '../styles/home.css';
import { useAuth } from '../auth/AuthContext';
import { useLayoutContext } from '../layouts/LayoutContext';
import { formatDate, todayIn, todayLabelIn } from '../lib/dates';
import { getDueStreaks, PERIODS } from '../lib/heatmaps';
import { capitalize, plural } from '../lib/text';
import { useState, useEffect, type SubmitEvent } from 'react';
import {
  finishLeadGoal,
  getGoalData,
  getPillarPeriods,
  getPillarsData,
  getUserName,
  getTodayActions,
} from '../lib/database';
import type { Enums } from '../lib/database.types';

type LeadGoal = Awaited<ReturnType<typeof getGoalData>>;
type Pillars = Awaited<ReturnType<typeof getPillarsData>>;
type Name = Awaited<ReturnType<typeof getUserName>>;
type Actions = Awaited<ReturnType<typeof getTodayActions>>;
type Outcome = Enums<'goal_completion_status'>;

const FINISH_OPTIONS: {
  value: Outcome;
  name: string;
  hint: string;
  dot?: string;
}[] = [
  {
    value: 'reached',
    name: 'Reached',
    hint: 'I hit my center statement.',
    dot: 'finish__dot--reached',
  },
  {
    value: 'partly',
    name: 'Partly',
    hint: 'Real progress, not all the way.',
    dot: 'finish__dot--partly',
  },
  { value: 'missed', name: 'Not reached', hint: 'It didn’t happen this time.' },
];

const RING_RADIUS = 47;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function Home() {
  const { signOut, session } = useAuth();
  const { refreshKey, timeZone } = useLayoutContext();
  const userId = session?.user.id;

  const [name, setName] = useState<Name>();
  const [goals, setGoals] = useState<LeadGoal>([]);

  const [goalsLoading, setGoalsLoading] = useState(true);
  const [pillars, setPillars] = useState<Pillars>([]);
  // Each pillar's current streak by pillar id, e.g. "3 weeks".
  const [streaks, setStreaks] = useState<Record<string, string>>({});
  const [actions, setActions] = useState<Actions>([]);
  const [error, setError] = useState<string | null>(null);

  const [pastOpen, setPastOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const activeGoal = goals.find((goal) => goal?.is_active === true);
  const activeGoalId = activeGoal?.id;

  const pastGoals = goals
    .filter((goal) => !goal.is_active)
    .sort((a, b) => {
      const aTime = a.completed_at ? new Date(a.completed_at).getTime() : 0;
      const bTime = b.completed_at ? new Date(b.completed_at).getTime() : 0;
      return bTime - aTime;
    });

  // Today in the profile's time zone, matching the actions listed below.
  const date = timeZone ? todayLabelIn(timeZone) : '';

  const daily = actions.filter((a) => a.frequency === 'daily');
  const doneCount = daily.filter((a) => a.done).length;
  const totalCount = daily.length;
  const leftCount = totalCount - doneCount;
  const overDueCount = actions.filter((a) => a.overdue).length;
  const donePercent = totalCount
    ? Math.round((doneCount / totalCount) * 100)
    : 0;
  const ringFill = (donePercent / 100) * RING_CIRCUMFERENCE;

  const handleSignOut = async () => {
    const error = await signOut();
    if (error) window.alert(error); // placeholder: swap for your own message/toast UI
  };

  const closeFinish = () => {
    setFinishOpen(false);
    setOutcome(null);
  };

  const handleFinish = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!outcome || !activeGoalId || !timeZone || !userId) return;
    try {
      await finishLeadGoal(activeGoalId, outcome, todayIn(timeZone));
      closeFinish();
      // The pillar/action effects skip fetching when there's no active goal,
      // so clear the finished goal's data here or it would linger.
      setPillars([]);
      setActions([]);
      setGoals(await getGoalData(userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  useEffect(() => {
    if (!userId) return;
    getUserName(userId)
      .then((data) => setName(data))
      .catch((err) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    getGoalData(userId)
      .then((data) => setGoals(data))
      .catch((err) => setError(err.message))
      .finally(() => setGoalsLoading(false));
  }, [userId]);

  useEffect(() => {
    if (!activeGoalId) return;

    getTodayActions(activeGoalId)
      .then((data) => setActions(data))
      .catch((err) => setError(err.message));
  }, [activeGoalId]);

  useEffect(() => {
    if (!activeGoalId) return;
    getPillarsData(activeGoalId)
      .then((data) => setPillars(data))
      .catch((err) => setError(err.message));
  }, [activeGoalId]);

  // The same streaks as the Heatmaps page: in days, weeks or months, depending on the pillar.
  useEffect(() => {
    let ignore = false;

    Promise.all(
      pillars.map(async ({ id }) => {
        const { frequency, periods } = await getPillarPeriods(id);
        const { current } = getDueStreaks(periods);
        return [id, plural(current, PERIODS[frequency].unit)] as const;
      }),
    )
      .then((entries) => {
        if (!ignore) setStreaks(Object.fromEntries(entries));
      })
      .catch(() => {
        if (!ignore) setError('Could not load your streaks.');
      });

    return () => {
      ignore = true;
    };
  }, [pillars, refreshKey]);

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">{date}</span>
          <h1 className="page-head__title">
            {name ? `Hi ${name.display_name}` : 'Hello'}
          </h1>
        </div>
        <button className="logout" type="button" onClick={handleSignOut}>
          <LogoutIcon />
          Log out
        </button>
      </header>

      {error && (
        <div className="card error-banner" role="alert">
          {error}
        </div>
      )}

      {!goalsLoading && !error && !activeGoal && (
        <StartGoal isNewUser={pastGoals.length === 0} />
      )}

      {activeGoal && (
        <>
          <section className="card card--lg goal">
            <span className="goal__eyebrow">
              <TargetIcon />
              {activeGoal.title}
            </span>
            <h2 className="goal__title">{activeGoal.center_statement}</h2>
            <span className="goal__meta">
              Started at {formatDate(activeGoal.start_date)}
            </span>
          </section>

          <section className="card card--lg today-sum">
            <svg
              className="ring"
              viewBox="0 0 112 112"
              role="img"
              aria-label={`${doneCount} of ${totalCount} daily tasks done`}
            >
              <circle className="ring__track" cx="56" cy="56" r={RING_RADIUS} />
              <circle
                className="ring__fill"
                cx="56"
                cy="56"
                r={RING_RADIUS}
                transform="rotate(-90 56 56)"
                strokeDasharray={`${ringFill} ${RING_CIRCUMFERENCE}`}
              />
              <text className="ring__text" x="56" y="63" textAnchor="middle">
                {donePercent}%
              </text>
            </svg>
            <div className="today-sum__text">
              <h2 className="today-sum__label">Today</h2>
              <span className="today-sum__count">
                {doneCount} of {totalCount} done
              </span>
              <span className="today-sum__left">
                <span
                  className="check check--sm check--overdue"
                  aria-hidden="true"
                />
                {overDueCount} overdue · {leftCount} left
              </span>
            </div>
          </section>

          <section className="pillars-section">
            {/* Up to 8 pillars. Two columns; an odd last pillar spans the full row (handled in CSS). */}
            <ul className="pillars">
              {pillars.map((pillar) => {
                const streak = streaks[pillar.id];
                return (
                  <li key={pillar.id}>
                    <Link
                      className="pillar"
                      to={`/heatmaps#${pillar.id}`}
                      aria-label={`${pillar.title} pillar${streak ? `, current streak ${streak}` : ''}`}
                    >
                      <span className="pillar__name">{pillar.title}</span>
                      <span className="pillar__meta">
                        {streak && (
                          <span className="pillar__streak">
                            <FlameIcon size={13} />
                            <span>{streak}</span>
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="goal-manage">
            <div className="goal-manage__buttons">
              <Link className="btn btn--ghost" to="/goal/edit">
                <PencilIcon />
                Edit goal
              </Link>
              <button
                className="btn btn--ghost goal-manage__finish"
                type="button"
                aria-expanded={finishOpen}
                aria-controls="finish-goal"
                onClick={() =>
                  finishOpen ? closeFinish() : setFinishOpen(true)
                }
              >
                <FlagIcon />
                Finish goal
              </button>
            </div>

            <form
              className="card finish"
              id="finish-goal"
              hidden={!finishOpen}
              onSubmit={handleFinish}
            >
              <fieldset className="finish__set">
                <legend className="finish__title">How did it go?</legend>
                <p className="finish__text">
                  Finishing ends this goal today. It moves to Past goals, and
                  its heatmaps and streaks are kept.
                </p>
                {FINISH_OPTIONS.map((option) => (
                  <label className="finish__option" key={option.value}>
                    <input
                      type="radio"
                      name="outcome"
                      value={option.value}
                      checked={outcome === option.value}
                      onChange={() => setOutcome(option.value)}
                    />
                    <span
                      className={`finish__dot ${option.dot ?? ''}`}
                      aria-hidden="true"
                    />
                    <span className="finish__label">
                      <span className="finish__name">{option.name}</span>
                      <span className="finish__hint">{option.hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="finish__actions">
                <button
                  className="btn btn--ghost"
                  type="button"
                  onClick={closeFinish}
                >
                  Keep going
                </button>
                <button
                  className="btn btn--primary"
                  type="submit"
                  disabled={!outcome}
                >
                  Finish goal
                </button>
              </div>
            </form>
          </section>
        </>
      )}

      {(activeGoal || pastGoals.length > 0) && (
        <section className="card collapse">
          <button
            className="collapse__toggle"
            type="button"
            aria-expanded={pastOpen}
            aria-controls="past-goals"
            onClick={() => setPastOpen((open) => !open)}
          >
            <HistoryIcon className="collapse__icon--muted" />
            <span className="collapse__label">Past goals</span>
            <ChevronIcon className="collapse__chevron" />
          </button>
          <ul className="collapse__body" id="past-goals" hidden={!pastOpen}>
            {pastGoals.length !== 0 ? (
              pastGoals.map((goal) => (
                <li className="past-goal" key={goal.id}>
                  <span className="past-goal__text">
                    <span className="past-goal__name">{goal.title}</span>
                    <span className="past-goal__dates">
                      {formatDate(goal.start_date)} –{' '}
                      {formatDate(goal.completed_at)}
                    </span>
                  </span>
                  {goal.completion_status && (
                    <span
                      className={`outcome outcome--${goal.completion_status}`}
                    >
                      {capitalize(goal.completion_status)}
                    </span>
                  )}
                </li>
              ))
            ) : (
              <li className="past-goal">No past goals</li>
            )}
          </ul>
        </section>
      )}
    </>
  );
}
