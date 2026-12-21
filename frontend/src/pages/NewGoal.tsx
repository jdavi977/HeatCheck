import { Link } from 'react-router';
import { CloseIcon, PlusIcon, TickIcon } from '../components/icons';
import '../styles/newgoal.css';

/* Static markup with hardcoded sample data. Shows the empty form; the error
   messages, max-pillars note and confirmation step are in place but hidden. */

const PILLAR_ROWS = [1, 2, 3];

const SAMPLE_PILLARS = ['Running', 'Nutrition', 'Sleep'];

export default function NewGoal() {
  return (
    <div className="goal-page">
      <header className="topbar">
        <h1 className="topbar__title">New lead goal</h1>
        <Link className="topbar__close" to="/" aria-label="Close">
          <CloseIcon />
        </Link>
      </header>

      {/* Step 1: the form */}
      <form className="goal-form" noValidate>
        <div className="goal-form__body">
          <div className="form-group">
            <label className="form-label" htmlFor="goal-title">
              Lead goal
            </label>
            <span className="form-hint" id="goal-title-hint">
              A broad aim that gets most of your energy for the next 3–6 months.
            </span>
            <textarea
              className="form-input form-input--area"
              id="goal-title"
              name="title"
              rows={2}
              placeholder="e.g. Get in shape and have more energy"
              aria-describedby="goal-title-hint goal-title-error"
            />
            <p className="form-error" id="goal-title-error" hidden>
              Give your goal a title.
            </p>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="goal-statement">
              Center statement
            </label>
            <span className="form-hint" id="goal-statement-hint">
              Your one main target. Make it concrete:{' '}
              <strong>what, when, where</strong> and{' '}
              <strong>how you’ll know</strong> you hit it.
            </span>
            <textarea
              className="form-input form-input--area"
              id="goal-statement"
              name="statement"
              rows={4}
              placeholder="e.g. Run a 5K at [event] on [date] without stopping to walk."
              aria-describedby="goal-statement-hint goal-statement-error"
            />
            <p className="form-error" id="goal-statement-error" hidden>
              Write your center statement.
            </p>
          </div>

          <fieldset className="form-group" aria-describedby="pillars-hint">
            <legend className="form-label">Pillars</legend>
            <span className="form-hint" id="pillars-hint">
              The areas you’ll break your statement into. Add up to 8.
            </span>
            <ul className="pillar-inputs">
              {PILLAR_ROWS.map((n) => (
                <li className="pillar-input" key={n}>
                  <label className="visually-hidden" htmlFor={`pillar-${n}`}>
                    Pillar {n}
                  </label>
                  <input
                    className="form-input"
                    id={`pillar-${n}`}
                    type="text"
                    autoComplete="off"
                    placeholder="Pillar name, e.g. Nutrition"
                  />
                  <button
                    className="pillar-input__remove"
                    type="button"
                    aria-label={`Remove pillar ${n}`}
                  >
                    <CloseIcon size={18} />
                  </button>
                </li>
              ))}
            </ul>
            <button className="add-pillar" type="button">
              <PlusIcon size={18} />
              Add pillar
            </button>
            <p className="form-hint" hidden>
              8 pillars is the most a goal can have.
            </p>
            <p className="form-error" id="pillars-error" hidden>
              Add at least one pillar.
            </p>
          </fieldset>
        </div>

        <div className="action-bar">
          <button
            className="btn btn--primary btn--block btn--tall"
            type="submit"
          >
            Create lead goal
          </button>
        </div>
      </form>

      {/* Step 2: confirmation */}
      <section className="goal-done" role="status" hidden>
        <span className="goal-done__icon" aria-hidden="true">
          <TickIcon size={26} strokeWidth={3} />
        </span>
        <h2 className="goal-done__title">Get in shape and have more energy</h2>
        <p className="goal-done__statement">
          Run the spring 5K in my city on May 1 without stopping to walk.
        </p>
        <ul className="goal-done__pillars" aria-label="Pillars">
          {SAMPLE_PILLARS.map((pillar) => (
            <li key={pillar}>{pillar}</li>
          ))}
        </ul>
        <Link className="btn btn--primary btn--block btn--tall" to="/">
          Go to Home
        </Link>
        <button className="text-link" type="button">
          Edit goal
        </button>
      </section>
    </div>
  );
}
