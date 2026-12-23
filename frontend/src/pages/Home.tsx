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
import '../styles/home.css';
import { useAuth } from '../auth/AuthContext';
import { useLayoutContext } from '../layouts/LayoutContext';
import { todayIn, todayLabelIn } from '../lib/dates';
import { capitalize } from '../lib/text';
import { useState, useEffect } from 'react';
import {
  finishLeadGoal,
  getGoalData,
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

/* Static markup with hardcoded sample data. */
export default function Home() {
  const [pastOpen, setPastOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const { signOut, session } = useAuth();
  const { timeZone } = useLayoutContext();
  const userId = session?.user.id;
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState<Name>();
  const [goals, setGoals] = useState<LeadGoal>([]);
  const [actions, setActions] = useState<Actions>([]);
  const activeGoal = goals.find((goal) => goal?.is_active === true);
  const activeGoalId = activeGoal?.id;
  const [pillars, setPillars] = useState<Pillars>([]);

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
  const RING_CIRCUMFERENCE = 2 * Math.PI * 47; // ring radius is 47
  const ringFill = (donePercent / 100) * RING_CIRCUMFERENCE;

  const handleSignOut = async () => {
    const error = await signOut();
    if (error) window.alert(error); // placeholder: swap for your own message/toast UI
  };

  const closeFinish = () => {
    setFinishOpen(false);
    setOutcome(null);
  };

  const handleFinish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!outcome || !activeGoalId || !timeZone || !userId) return;
    try {
      await finishLeadGoal(activeGoalId, outcome, todayIn(timeZone));
      closeFinish();
      setPillars([]);
      setActions([]);
      setGoals(await getGoalData(userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const formatDate = (date: string | null) => {
    if (date === null) return;
    const [y, m, d] = date.split('-').map(Number);
    const JS_MONTH_OFFSET = 1;
    return new Date(y, m - JS_MONTH_OFFSET, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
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
      .catch((err) => setError(err.message));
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

      <section className="card card--lg goal" aria-labelledby="goal-title">
        <span className="goal__eyebrow">
          <TargetIcon />
          {error ? error : (activeGoal?.title ?? 'No active goal yet')}{' '}
        </span>
        <h2 className="goal__title" id="goal-title">
          {error
            ? error
            : (activeGoal?.center_statement ?? 'No active goal yet')}
        </h2>
        <span className="goal__meta">
          {activeGoal ? `Started at ${formatDate(activeGoal?.start_date)}` : ''}
        </span>
      </section>

      <section
        className="card card--lg today-sum"
        aria-labelledby="today-label"
      >
        <svg
          className="ring"
          viewBox="0 0 112 112"
          role="img"
          aria-label={`${doneCount} of ${totalCount} daily tasks done`}
        >
          <circle className="ring__track" cx="56" cy="56" r="47" />
          <circle
            className="ring__fill"
            cx="56"
            cy="56"
            r="47"
            transform="rotate(-90 56 56)"
            strokeDasharray={`${ringFill} ${RING_CIRCUMFERENCE}`}
          />
          <text className="ring__text" x="56" y="63" textAnchor="middle">
            {donePercent}%
          </text>
        </svg>
        <div className="today-sum__text">
          <h2 className="today-sum__label" id="today-label">
            Today
          </h2>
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

      <section className="pillars-section" aria-labelledby="pillars-title">
        {/* Up to 8 pillars. Two columns; an odd last pillar spans the full row (handled in CSS). */}
        <ul className="pillars">
          {pillars.map((pillar) => {
            // Placeholder until streak/history data is wired up.
            const streak = 18;
            return (
              <li key={pillar.title}>
                <Link
                  className="pillar"
                  to={`/heatmaps#${pillar.title.toLowerCase()}`}
                  aria-label={`${pillar.title} pillar, ${streak}-day streak`}
                >
                  <span className="pillar__name">{pillar.title}</span>
                  <span className="pillar__meta">
                    <span className="pillar__streak">
                      <FlameIcon size={13} />
                      <span>{streak} days</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {activeGoal && (
        <section className="goal-manage" aria-label="Manage lead goal">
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
              onClick={() => (finishOpen ? closeFinish() : setFinishOpen(true))}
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
                Finishing ends this goal today. It moves to Past goals, and its
                heatmaps and streaks are kept.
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
      )}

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
          {goals ? (
            goals
              .filter((goal) => goal.is_active === false)
              .map((goal) => (
                <li className="past-goal">
                  <span className="past-goal__text">
                    <span className="past-goal__name">{goal.title}</span>
                    <span className="past-goal__dates">
                      {formatDate(goal.start_date)} –{' '}
                      {formatDate(goal.completed_at)}
                    </span>
                  </span>
                  <span className="outcome outcome--reached">
                    {goal.completion_status &&
                      capitalize(goal.completion_status)}
                  </span>
                </li>
              ))
          ) : (
            <li className="past-goal">'No past goals'</li>
          )}
        </ul>
      </section>
    </>
  );
}
