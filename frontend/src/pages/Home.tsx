import { Link } from 'react-router';

export default function Home() {
  return (
    <div className="page">
      <section className="today-head">
        <div className="today-head__title">
          <span className="eyebrow">Weekday · Week 0</span>
          <h1>Month Day</h1>
        </div>
        <div className="today-head__stats">
          <div className="stat-card">
            <span className="stat-card__label">Today's daily actions</span>
            <span className="stat-card__value">
              0 <span className="muted">/ 0</span>
            </span>
            <span className="progress">
              <span />
            </span>
          </div>
          <div className="stat-card stat-card--streaks">
            <span className="stat-card__label">Pillar streaks</span>
            <ul className="streak-list">
              <li>
                <span className="dot" />
                Pillar
                <strong>0</strong>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="card card--strong season-card">
        <span className="flame-box season-card__icon" />
        <div className="season-card__text">
          <span className="eyebrow">Season · Start – End</span>
          <h2>Season goal</h2>
          <p className="text-2">Goal statement</p>
        </div>
        <div className="season-card__progress">
          <span className="small muted">
            Day <strong>0</strong> of 0
          </span>
          <span className="progress">
            <span />
          </span>
        </div>
      </section>

      <section className="stack">
        <div className="row-between">
          <h2>To-do</h2>
        </div>

        <div className="today-cols">
          <div className="card today-col">
            <div className="today-col__head">
              <h3>Daily</h3>
              <span className="mono muted small">Today</span>
            </div>
            <div className="week-strip" />
            <ul className="task-list" />
          </div>

          <div className="card today-col">
            <div className="today-col__head">
              <h3>Weekly</h3>
              <span className="mono muted small">Week range</span>
            </div>
            <ul className="task-list" />
          </div>

          <div className="card today-col">
            <div className="today-col__head">
              <h3>Monthly</h3>
              <span className="mono muted small">Month · days left</span>
            </div>
            <ul className="task-list" />
          </div>
        </div>
      </section>

      <section className="stack">
        <div className="row-between">
          <h2>Pillars</h2>
          <Link to="/dashboard" className="link-arrow">
            All heatmaps
          </Link>
        </div>

        <article className="card pillar-card">
          <div className="row-between">
            <div className="pillar-card__title">
              <span className="pillar-swatch" />
              <h3>Pillar</h3>
              <span className="muted">0 actions</span>
            </div>
            <span className="pillar-card__stats">
              <strong>0</strong> day streak
            </span>
          </div>
          <div className="row-between">
            <div className="pillar-card__links">
              <button type="button" className="btn btn--text">
                Add action
              </button>
              <Link to="/dashboard" className="small-link">
                Open heatmap
              </Link>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
