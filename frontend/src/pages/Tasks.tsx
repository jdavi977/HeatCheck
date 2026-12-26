import {
  ChevronIcon,
  CircleTickIcon,
  ClockIcon,
  FlameIcon,
  TickIcon,
} from '../components/icons';
import Tabs from '../components/Tabs';
import '../styles/tasks.css';
import { useState, useEffect } from 'react';
import {
  getActiveGoalId,
  getGoalStreak,
  getTodayActions,
  addActionComplete,
  removeActionComplete,
  type Frequency,
} from '../lib/database';
import { useAuth } from '../auth/AuthContext';
import { useLayoutContext } from '../layouts/LayoutContext';
import { parseDate, shortMonth, todayLabelIn } from '../lib/dates';
import { capitalize } from '../lib/text';

type ActiveGoalId = Awaited<ReturnType<typeof getActiveGoalId>>;
type Actions = Awaited<ReturnType<typeof getTodayActions>>;

const FREQUENCY_TABS: { id: Frequency; title: string }[] = [
  { id: 'daily', title: 'Daily' },
  { id: 'weekly', title: 'Weekly' },
  { id: 'monthly', title: 'Monthly' },
];

// e.g. "Dec 01"
const formatMonthDay = (date: Date) => {
  const day = String(date.getDate()).padStart(2, '0');
  return `${shortMonth(date)} ${day}`;
};

// The due date (last day of the current period, from the database): the weekday
// for weekly tasks ("Sunday"), the date for monthly tasks ("Dec 31"), nothing for
// daily tasks.
const formatDueDate = (dueDate: string, frequency: Frequency) => {
  if (frequency === 'daily') return '';

  const date = parseDate(dueDate);
  if (frequency === 'weekly') {
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return formatMonthDay(date);
};

export default function Tasks() {
  const { session } = useAuth();
  const { refreshKey, timeZone } = useLayoutContext();
  const userId = session?.user.id;

  const [activeGoalId, setActiveGoalId] = useState<ActiveGoalId>();
  const [actions, setActions] = useState<Actions>([]);
  const [streak, setStreak] = useState<number>();
  // Goes up when a task is checked off or undone, to reload the streak.
  const [completionKey, setCompletionKey] = useState(0);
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
      setCompletionKey((key) => key + 1);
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
      setCompletionKey((key) => key + 1);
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

  useEffect(() => {
    if (!activeGoalId) return;
    let ignore = false;

    getGoalStreak(activeGoalId)
      .then((data) => {
        if (!ignore) setStreak(data);
      })
      .catch(() => {
        if (ignore) return;
        setStreak(undefined);
        setError('Could not load your streak.');
      });

    return () => {
      ignore = true;
    };
  }, [activeGoalId, refreshKey, completionKey]);

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">{date}</span>
          <h1 className="page-head__title">Today</h1>
        </div>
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
          {streak !== undefined && (
            <span className="streak">
              <FlameIcon />
              {streak}-day streak
            </span>
          )}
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
                    {capitalize(action.frequency)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Tabs
        label="How often"
        tabs={FREQUENCY_TABS}
        selectedId={tabOpen}
        onSelect={setTabOpen}
        panelId="cadence-panel"
      />

      <div
        id="cadence-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tabOpen}`}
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
            const dueDate = formatDueDate(action.due_date, action.frequency);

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
                      {dueDate && ` · Due - ${dueDate}`}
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
