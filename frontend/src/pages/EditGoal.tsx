import { Link } from 'react-router';
import {
  BackIcon,
  ChevronIcon,
  PencilIcon,
  PlusIcon,
} from '../components/icons';
import '../styles/newgoal.css'; // page shell: topbar, goal-form, action-bar, add-pillar
import '../styles/editgoal.css';

const FREQ = ['Daily', 'Weekly', 'Monthly'];
const DIFF = ['Easy', 'Medium', 'Hard'];

export default function EditGoal() {
  return (
    <div className="goal-page">
      <header className="topbar">
        <Link className="topbar__close" to="/" aria-label="Back to Home">
          <BackIcon />
        </Link>
        <h1 className="topbar__title">Edit lead goal</h1>
      </header>

      <form className="goal-form" noValidate>
        <div className="goal-form__body">
          <section className="edit-card" aria-label="Goal">
            <div className="form-group">
              <label className="form-label" htmlFor="goal-title">
                Lead goal
              </label>
              <textarea
                className="form-input form-input--area"
                id="goal-title"
                name="title"
                rows={2}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="goal-statement">
                Center statement
              </label>
              <textarea
                className="form-input form-input--area"
                id="goal-statement"
                name="statement"
                rows={3}
                aria-describedby="goal-statement-hint"
              />
              <span className="form-hint" id="goal-statement-hint">
                What, when, where and how you’ll know you hit it.
              </span>
            </div>
          </section>

          <section className="edit-pillars" aria-labelledby="pillars-title">
            <div className="edit-pillars__head">
              <h2 className="edit-pillars__title" id="pillars-title">
                Pillars and actions
              </h2>
              <span className="form-hint">Tap a pillar to edit</span>
            </div>

            <div className="edit-pillars__list">
              {/* One pillar card, shown open. Closed: drop .is-open and the body. */}
              <article className="pillar-card is-open">
                <button
                  className="pillar-card__toggle"
                  type="button"
                  aria-expanded="true"
                >
                  <span className="pillar-card__name">Body</span>
                  <span className="pillar-card__count">1 action</span>
                  <ChevronIcon className="pillar-card__chevron" />
                </button>

                <div className="pillar-card__body">
                  <div className="form-group">
                    <label className="edit-sub" htmlFor="pillar-name">
                      Pillar name
                    </label>
                    <input
                      className="form-input"
                      id="pillar-name"
                      type="text"
                      autoComplete="off"
                      placeholder="Name this pillar"
                    />
                  </div>

                  <span className="edit-sub">Actions</span>
                  <ul className="action-list">
                    {/* One action, shown open. Closed: drop .is-open and the editor. */}
                    <li className="action-item is-open">
                      <button
                        className="action-item__toggle"
                        type="button"
                        aria-expanded="true"
                      >
                        <span className="action-item__text">
                          <span className="action-item__name">Morning run</span>
                          <span className="action-item__meta">
                            Daily · Hard
                          </span>
                        </span>
                        <PencilIcon />
                      </button>

                      <div className="action-editor">
                        <label
                          className="visually-hidden"
                          htmlFor="action-name"
                        >
                          Action name
                        </label>
                        <input
                          className="form-input"
                          id="action-name"
                          type="text"
                          autoComplete="off"
                          placeholder="Name the action"
                        />
                        <Seg label="How often" options={FREQ} value="Daily" />
                        <Seg label="Difficulty" options={DIFF} value="Hard" />
                        <div className="action-editor__foot">
                          <button className="link-danger" type="button">
                            Delete action
                          </button>
                          <button className="btn-small" type="button">
                            Done
                          </button>
                        </div>
                      </div>
                    </li>
                  </ul>

                  <button className="add-dashed" type="button">
                    <PlusIcon size={16} />
                    Add action
                  </button>
                  <button className="link-danger" type="button">
                    Remove this pillar
                  </button>
                </div>
              </article>
            </div>

            <button className="add-pillar" type="button">
              <PlusIcon size={18} />
              Add pillar
            </button>
          </section>
        </div>

        <div className="action-bar">
          <p className="save-status" role="status"></p>
          <button
            className="btn btn--primary btn--block btn--tall"
            type="submit"
          >
            Save changes
          </button>
        </div>
      </form>
    </div>
  );
}

function Seg({
  label,
  options,
  value,
}: {
  label: string;
  options: string[];
  value: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          className="seg__opt"
          type="button"
          role="radio"
          aria-checked={option === value}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
