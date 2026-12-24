import {
  ChevronIcon,
  CircleTickIcon,
  ClockIcon,
  FlameIcon,
  TickIcon,
} from '../components/icons';
import '../styles/tasks.css';
import { useState, useEffect } from 'react';
import {
  getActiveGoalId,
  getTodayActions,
  addActionComplete,
  removeActionComplete,
  type Frequency,
} from '../lib/database';
import { useAuth } from '../auth/AuthContext';
import { useLayoutContext } from '../layouts/LayoutContext';
import { todayLabelIn } from '../lib/dates';
import { capitalize } from '../lib/text';

type ActiveGoalId = Awaited<ReturnType<typeof getActiveGoalId>>;
type Actions = Awaited<ReturnType<typeof getTodayActions>>;

const formatOverdueDate = (period: string, frequency: Frequency) => {
  if (frequency === 'daily') return '';

  const date = new Date(`${period}T00:00`);
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' });
  if (frequency === 'weekly') return weekday;

  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  return `${weekday} ${day}/${month}`;
};

/* Static markup with hardcoded sample data. Shows the Daily tab selected. */
export default function Tasks() {
  const { session } = useAuth();
  const { refreshKey, timeZone } = useLayoutContext();
  const userId = session?.user.id;

  const [activeGoalId, setActiveGoalId] = useState<ActiveGoalId>();
  const [actions, setActions] = useState<Actions>([]);
  const [error, setError] = useState<string | null>(null);

  const [tabOpen, setTabOpen] = useState<Frequency>('daily');
  const [actionOpen, setActionOpen] = useState(false);

  const overDue = actions.filter((a) => a.overdue);
  const tabList = actions.filter((a) => a.frequency === tabOpen && !a.done);
  const finished = actions.filter((a) => a.frequency === tabOpen && a.done);

  const totalCount = tabList.length + finished.length;
  const doneCount = finished.length;
  const donePercent = totalCount ? (doneCount / totalCount) * 100 : 0;

  // Today in the profile's time zone, matching the actions listed below.
  const date = timeZone ? todayLabelIn(timeZone) : '';

  const addAction = async (actionId: string, period: string) => {
    if (!activeGoalId) return;

    try {
      await addActionComplete(actionId, period);
      setActions(await getTodayActions(activeGoalId));
      setError(null);
    } catch {
      setError('Could not mark the task done. Please try again.');
    }
  };

  const undoAction = async (actionId: string, period: string) => {
    if (!activeGoalId) return;

    try {
      await removeActionComplete(actionId, period);
      setActions(await getTodayActions(activeGoalId));
      setError(null);
    } catch {
      setError('Could not undo the task. Please try again.');
    }
  };

  useEffect(() => {
    if (!userId) return;
    getActiveGoalId(userId)
      .then((data) => setActiveGoalId(data))
      .catch(() => setError('Could not load your active goal.'));
  }, [userId]);

  useEffect(() => {
    if (!activeGoalId) return;
    getTodayActions(activeGoalId)
      .then((data) => setActions(data))
      .catch(() => setError("Could not load today's tasks."));
  }, [activeGoalId, refreshKey]);

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">{date}</span>
          <h1 className="page-head__title">Today</h1>
        </div>
        <button className="avatar" type="button" aria-label="Account">
          J
        </button>
      </header>

      {error && (
        <div className="card error-banner" role="alert">
          {error}
        </div>
      )}

      <div className="card progress-card">
        <div className="progress-card__row">
          <span className="progress-card__label">
            {doneCount} of {totalCount} {tabOpen} tasks done
          </span>
          <span className="streak">
            <FlameIcon />
            24-day streak
          </span>
        </div>
        <span
          className="bar"
          role="progressbar"
          aria-label={`${tabOpen} tasks done`}
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-valuenow={doneCount}
        >
          <span className="bar__fill" style={{ width: `${donePercent}%` }} />
        </span>
      </div>

      <section className="section">
        <h2 className="section-title">
          <ClockIcon className="section-title__icon" />
          Overdue
        </h2>
        <ul className="task-group">
          {overDue.map((action) => {
            const overdueDate = formatOverdueDate(
              action.current_period,
              action.frequency,
            );

            return (
              <li>
                <button
                  className="task"
                  type="button"
                  aria-label="Write a blog post, overdue. Mark done"
                  onClick={() => addAction(action.id, action.previous_period)}
                >
                  <span className="check check--overdue" aria-hidden="true" />
                  <span className="task__body">
                    <span className="task__name">{action.title}</span>
                    <span className="task__meta task__meta--strong">
                      <span className="tag tag--personal">
                        {action.pillar_title}
                      </span>
                      {action.frequency.charAt(0).toUpperCase() +
                        action.frequency.slice(1)}{' '}
                      · was due{overdueDate && ` ${overdueDate}`}
                    </span>
          {overDue.map((action) => (
            <li key={action.id}>
              <button
                className="task"
                type="button"
                onClick={() => addAction(action.id, action.previous_period)}
              >
                <span className="check check--overdue" aria-hidden="true" />
                <span className="task__body">
                  <span className="task__name">{action.title}</span>
                  <span className="task__meta task__meta--strong">
                    <span className="tag tag--personal">
                      {action.pillar_title}
                    </span>
                    {capitalize(action.frequency)} · was due{' '}
                    {action.previous_period &&
                      new Date(
                        `${action.previous_period}T00:00`,
                      ).toLocaleDateString('en-US', {
                        weekday: 'long',
                      })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="segmented" role="tablist" aria-label="How often">
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-daily"
          aria-controls="cadence-panel"
          aria-selected={tabOpen === 'daily'}
          onClick={() => setTabOpen('daily')}
        >
          Daily
        </button>
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-weekly"
          aria-controls="cadence-panel"
          aria-selected={tabOpen === 'weekly'}
          onClick={() => setTabOpen('weekly')}
          tabIndex={-1}
        >
          Weekly
        </button>
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-monthly"
          aria-controls="cadence-panel"
          aria-selected={tabOpen === 'monthly'}
          onClick={() => setTabOpen('monthly')}
          tabIndex={-1}
        >
          Monthly
        </button>
      </div>

      <div
        id="cadence-panel"
        role="tabpanel"
        aria-labelledby="tab-daily"
        className="section"
      >
        <div
          className="card all-done"
          role="status"
          hidden={totalCount === 0 || doneCount < totalCount}
        >
          <span className="all-done__icon">
            <TickIcon size={16} strokeWidth={3} />
          </span>
          <strong>All {tabOpen} tasks done</strong>
        </div>
        <ul className="task-list">
          {tabList.map((action) => {
            return (
              <li key={action.id}>
                <button
                  className="task"
                  type="button"
                  onClick={() => addAction(action.id, action.current_period)}
                >
                  <span className="check check--today" aria-hidden="true" />
                  <span className="task__body">
                    <span className="task__name">{action.title}</span>
                    <span className="task__meta">
                      <span className="tag tag--personal">
                        {action.pillar_title}
                      </span>
                      {capitalize(action.difficulty)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <section className="card collapse">
        <button
          className="collapse__toggle"
          type="button"
          aria-expanded={actionOpen}
          aria-controls="finished"
          onClick={() => setActionOpen((open) => !open)}
        >
          <CircleTickIcon className="collapse__icon--done" />
          <span className="collapse__label">Finished tasks</span>
          <ChevronIcon className="collapse__chevron" />
        </button>
        <ul className="collapse__body" id="finished" hidden={!actionOpen}>
          {finished.map((action) => (
            <li key={action.id}>
              <button
                className="task task--finished"
                type="button"
                aria-pressed="true"
                onClick={() => undoAction(action.id, action.current_period)}
              >
                <span className="check check--done" aria-hidden="true">
                  <TickIcon />
                </span>
                <span className="task__body">
                  <span className="task__name">{action.title}</span>
                  <span className="task__sub">
                    {action.pillar_title} · {capitalize(action.frequency)}
                  </span>
                </span>
                <span className="task__undo">Undo</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
