import { Link } from 'react-router';
import {
  ChevronIcon,
  CirclePlusIcon,
  FlameIcon,
  HistoryIcon,
  LogoutIcon,
  TargetIcon,
} from '../components/icons';
import '../styles/home.css';
import { useAuth } from '../auth/AuthContext';

/* Static markup with hardcoded sample data. */
export default function Home() {
  const { signOut } = useAuth();
  const handleSignOut = async () => {
    const error = await signOut();
    if (error) window.alert(error); // placeholder: swap for your own message/toast UI
  };

  return (
    <>
      <header className="page-head">
        <div className="page-head__titles">
          <span className="page-head__date">Saturday, October 17</span>
          <h1 className="page-head__title">Hi, J</h1>
        </div>
        <button className="logout" type="button" onClick={handleSignOut}>
          <LogoutIcon />
          Log out
        </button>
      </header>

      <section className="card card--lg goal" aria-labelledby="goal-title">
        <span className="goal__eyebrow">
          <TargetIcon />
          Your lead goal
        </span>
        <h2 className="goal__title" id="goal-title">
          Run my first half marathon — and keep reading and guitar going.
        </h2>
        <span className="goal__meta">Day 41 · started Sep 7</span>
      </section>

      <section
        className="card card--lg today-sum"
        aria-labelledby="today-label"
      >
        {/* 2 of 5 = 40%. Ring circumference is 2π × 47 ≈ 295.3, so 40% ≈ 118.1. */}
        <svg
          className="ring"
          viewBox="0 0 112 112"
          role="img"
          aria-label="2 of 5 daily tasks done"
        >
          <circle className="ring__track" cx="56" cy="56" r="47" />
          <circle
            className="ring__fill"
            cx="56"
            cy="56"
            r="47"
            transform="rotate(-90 56 56)"
            strokeDasharray="118.1 295.3"
          />
          <text className="ring__text" x="56" y="63" textAnchor="middle">
            40%
          </text>
        </svg>
        <div className="today-sum__text">
          <h2 className="today-sum__label" id="today-label">
            Today
          </h2>
          <span className="today-sum__count">2 of 5 done</span>
          <span className="today-sum__left">
            <span
              className="check check--sm check--overdue"
              aria-hidden="true"
            />
            1 overdue · 3 left
          </span>
        </div>
      </section>

      <nav className="pillars" aria-label="Pillars">
        <Link
          className="pillar"
          to="/heatmaps#body"
          aria-label="Body pillar, 18-day streak"
        >
          <span className="tag tag--lg tag--health">Body</span>
          <span className="pillar__streak">
            <FlameIcon size={13} />
            18-day streak
          </span>
        </Link>
        <Link
          className="pillar"
          to="/heatmaps#mind"
          aria-label="Mind pillar, 9-day streak"
        >
          <span className="tag tag--lg tag--learning">Mind</span>
          <span className="pillar__streak">
            <FlameIcon size={13} />
            9-day streak
          </span>
        </Link>
        <Link
          className="pillar"
          to="/heatmaps#craft"
          aria-label="Craft pillar, 4-day streak"
        >
          <span className="tag tag--lg tag--personal">Craft</span>
          <span className="pillar__streak">
            <FlameIcon size={13} />
            4-day streak
          </span>
        </Link>
      </nav>

      <section className="card collapse">
        <button
          className="collapse__toggle"
          type="button"
          aria-expanded="false"
          aria-controls="past-goals"
        >
          <HistoryIcon className="collapse__icon--muted" />
          <span className="collapse__label">Past goals</span>
          <ChevronIcon className="collapse__chevron" />
        </button>
        <ul className="collapse__body" id="past-goals" hidden>
          <li className="past-goal">
            <span className="past-goal__text">
              <span className="past-goal__name">Run 5 km without stopping</span>
              <span className="past-goal__dates">Jun 1 – Aug 23</span>
            </span>
            <span className="outcome outcome--reached">Reached</span>
          </li>
          <li className="past-goal">
            <span className="past-goal__text">
              <span className="past-goal__name">Read 12 books</span>
              <span className="past-goal__dates">Mar 2 – May 24</span>
            </span>
            <span className="outcome outcome--partly">Partly</span>
          </li>
          <li className="past-goal">
            <span className="past-goal__text">
              <span className="past-goal__name">Build a morning routine</span>
              <span className="past-goal__dates">Jan 5 – Feb 1</span>
            </span>
            <span className="outcome outcome--missed">Not reached</span>
          </li>
        </ul>
      </section>

      <section className="card collapse">
        <button
          className="collapse__toggle"
          type="button"
          aria-expanded="false"
          aria-controls="new-goal"
        >
          <CirclePlusIcon />
          <span className="collapse__label">Start a new lead goal</span>
          <ChevronIcon className="collapse__chevron" />
        </button>
        <div className="collapse__body new-goal" id="new-goal" hidden>
          <div className="new-goal__ask">
            <p className="new-goal__intro">
              You can only work on one lead goal at a time. Starting a new one{' '}
              <strong>stops your current goal</strong>.
            </p>
            <ul className="new-goal__list">
              <li>It moves to Past goals.</li>
              <li>Its heatmaps and streaks are kept.</li>
              <li>Its pillars and tasks stop showing on Today.</li>
            </ul>
            <button className="btn btn--danger btn--block" type="button">
              Stop current goal and start new
            </button>
          </div>
          <div
            className="confirm"
            role="alertdialog"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-text"
            hidden
          >
            <strong className="confirm__title" id="confirm-title">
              Stop “Run my first half marathon”?
            </strong>
            <span className="confirm__text" id="confirm-text">
              It ends today, on day 41. You can’t restart it later.
            </span>
            <div className="confirm__actions">
              <button className="btn btn--ghost" type="button">
                Keep it
              </button>
              <button className="btn btn--primary" type="button">
                Yes, stop it
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
