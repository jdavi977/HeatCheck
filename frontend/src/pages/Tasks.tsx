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
  getActionsByFrequency,
  type Frequency,
} from '../lib/database';
import { useAuth } from '../auth/AuthContext';

type ActiveGoalId = Awaited<ReturnType<typeof getActiveGoalId>>;
type Actions = Awaited<ReturnType<typeof getActionsByFrequency>>;

/* Static markup with hardcoded sample data. Shows the Daily tab selected. */
export default function Tasks() {
  const [tabOpen, setTabOpen] = useState<Frequency>('daily');
  const [error, setError] = useState(null);
  const [activeGoalId, setActiveGoalId] = useState<ActiveGoalId>();
  const [actions, setActions] = useState<Actions>([]);

  const { session } = useAuth();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    getActiveGoalId(userId)
      .then((data) => setActiveGoalId(data))
      .catch((err) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    if (!activeGoalId) return;
    getActionsByFrequency(activeGoalId, tabOpen)
      .then((data) => setActions(data))
      .catch((err) => setError(err.message));
  }, [activeGoalId, tabOpen]);

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">Saturday, October 17</span>
          <h1 className="page-head__title">Today</h1>
        </div>
        <button className="avatar" type="button" aria-label="Account">
          J
        </button>
      </header>

      <div className="card progress-card">
        <div className="progress-card__row">
          <span className="progress-card__label">2 of 5 daily tasks done</span>
          <span className="streak">
            <FlameIcon />
            24-day streak
          </span>
        </div>
        <span
          className="bar"
          role="progressbar"
          aria-label="Daily tasks done"
          aria-valuemin={0}
          aria-valuemax={5}
          aria-valuenow={2}
        >
          <span className="bar__fill" style={{ width: '40%' }} />
        </span>
      </div>

      <section className="section" aria-labelledby="overdue-title">
        <h2 className="section-title" id="overdue-title">
          <ClockIcon className="section-title__icon" />
          Overdue
        </h2>
        <ul className="task-group">
          <li>
            <button
              className="task"
              type="button"
              aria-label="Write a blog post, overdue. Mark done"
            >
              <span className="check check--overdue" aria-hidden="true" />
              <span className="task__body">
                <span className="task__name">Write a blog post</span>
                <span className="task__meta task__meta--strong">
                  <span className="tag tag--personal">Personal</span>
                  Weekly · was due Thursday
                </span>
              </span>
            </button>
          </li>
          <li>
            <button
              className="task"
              type="button"
              aria-label="Plan next month’s long runs, overdue. Mark done"
            >
              <span className="check check--overdue" aria-hidden="true" />
              <span className="task__body">
                <span className="task__name">Plan next month’s long runs</span>
                <span className="task__meta task__meta--strong">
                  <span className="tag tag--health">Health</span>
                  Monthly · was due Oct 15
                </span>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <div className="segmented" role="tablist" aria-label="How often">
        <button
          className="segmented__tab"
          type="button"
          role="tab"
          id="tab-daily"
          aria-controls="cadence-panel"
          aria-selected={tabOpen === 'daily' ? true : false}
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
          aria-selected={tabOpen === 'weekly' ? true : false}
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
          aria-selected={tabOpen === 'monthly' ? true : false}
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
        <div className="card all-done" role="status" hidden>
          <span className="all-done__icon">
            <TickIcon size={16} strokeWidth={3} />
          </span>
          <strong>All daily tasks done</strong>
        </div>
        <ul className="task-list">
          {actions.map((action) => {
            return (
              <li key={action.id}>
                <button
                  className="task"
                  type="button"
                  aria-label="Practice guitar, due today. Mark done"
                >
                  <span className="check check--today" aria-hidden="true" />
                  <span className="task__body">
                    <span className="task__name">{action.title}</span>
                    <span className="task__meta">
                      <span className="tag tag--personal">
                        {action.pillar.title}
                      </span>
                      {action.difficulty.charAt(0).toUpperCase() +
                        action.difficulty.slice(1)}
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
          aria-expanded="false"
          aria-controls="finished"
        >
          <CircleTickIcon className="collapse__icon--done" />
          <span className="collapse__label">Finished tasks</span>
          <ChevronIcon className="collapse__chevron" />
        </button>
        <ul className="collapse__body" id="finished" hidden>
          <li>
            <button
              className="task task--finished"
              type="button"
              aria-pressed="true"
              aria-label="Morning run, finished. Tap to mark not done"
            >
              <span className="check check--done" aria-hidden="true">
                <TickIcon />
              </span>
              <span className="task__body">
                <span className="task__name">Morning run</span>
                <span className="task__sub">Health · Daily</span>
              </span>
              <span className="task__undo">Undo</span>
            </button>
          </li>
          <li>
            <button
              className="task task--finished"
              type="button"
              aria-pressed="true"
              aria-label="Read 20 pages, finished. Tap to mark not done"
            >
              <span className="check check--done" aria-hidden="true">
                <TickIcon />
              </span>
              <span className="task__body">
                <span className="task__name">Read 20 pages</span>
                <span className="task__sub">Learning · Daily</span>
              </span>
              <span className="task__undo">Undo</span>
            </button>
          </li>
        </ul>
      </section>
    </>
  );
}
