import { Link, useNavigate } from 'react-router';
import { CloseIcon, PlusIcon, TickIcon } from '../components/icons';
import '../styles/newgoal.css';
import { useRef, useState, type SubmitEvent } from 'react';
import { insertLeadGoal } from '../lib/database';
import { todayIn } from '../lib/dates';
import { useLayoutContext } from '../layouts/LayoutContext';

const SAMPLE_PILLARS = ['Running', 'Nutrition', 'Sleep'];
const STARTING_ROWS = 3;
const MAX_PILLARS = 8;

export default function NewGoal() {
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const { timeZone } = useLayoutContext();

  const [pillarIds, setPillarIds] = useState([0, 1, 2]);
  const nextPillarId = useRef(STARTING_ROWS);
  const atMaxPillars = pillarIds.length >= MAX_PILLARS;

  function addPillar() {
    if (atMaxPillars) return;
    const id = nextPillarId.current++;
    setPillarIds((ids) => [...ids, id]);
  }

  function removePillar(id: number) {
    setPillarIds((ids) => ids.filter((other) => other !== id));
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting || !timeZone) return;
    const formData = new FormData(event.currentTarget);

    const title = String(formData.get('title') ?? '').trim();
    const statement = String(formData.get('statement') ?? '').trim();
    const pillars = formData
      .getAll('pillar')
      .map((p) => String(p).trim())
      .filter(Boolean);

    if (!title) {
      setMessage('Give your goal a title.');
      return;
    }
    if (!statement) {
      setMessage('Write your center statement.');
      return;
    }
    if (pillars.length === 0) {
      setMessage('Add at least one pillar.');
      return;
    }

    setMessage(null);
    setSubmitting(true);

    try {
      await insertLeadGoal(title, statement, todayIn(timeZone), pillars);
      navigate('/');
    } catch (err) {
      console.error(err);
      setMessage((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="goal-page">
      <header className="topbar">
        <h1 className="topbar__title">New lead goal</h1>
        <Link className="topbar__close" to="/" aria-label="Close">
          <CloseIcon />
        </Link>
      </header>

      {/* Step 1: the form */}
      <form className="goal-form" noValidate onSubmit={handleSubmit}>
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
              {pillarIds.map((id, index) => (
                <li className="pillar-input" key={id}>
                  <label className="visually-hidden" htmlFor={`pillar-${id}`}>
                    Pillar {index + 1}
                  </label>
                  <input
                    className="form-input"
                    id={`pillar-${id}`}
                    name="pillar"
                    type="text"
                    autoComplete="off"
                    autoFocus={id >= STARTING_ROWS} // only rows the user added
                    placeholder={
                      SAMPLE_PILLARS[id]
                        ? `Pillar name, e.g. ${SAMPLE_PILLARS[id]}`
                        : 'Pillar name'
                    }
                  />
                  {pillarIds.length > 1 && (
                    <button
                      className="pillar-input__remove"
                      type="button"
                      aria-label={`Remove pillar ${index + 1}`}
                      onClick={() => removePillar(id)}
                    >
                      <CloseIcon size={18} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button
              className="add-pillar"
              type="button"
              hidden={atMaxPillars}
              onClick={addPillar}
            >
              <PlusIcon size={18} />
              Add pillar
            </button>
            <p className="form-hint" hidden={!atMaxPillars}>
              8 pillars is the most a goal can have.
            </p>
            <p className="form-error" id="pillars-error" hidden>
              Add at least one pillar.
            </p>
          </fieldset>
        </div>

        <div className="action-bar">
          {message && (
            <div className="card error-banner" role="alert">
              {message}
            </div>
          )}
          <button
            className="btn btn--primary btn--block btn--tall"
            type="submit"
            disabled={submitting || !timeZone}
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
