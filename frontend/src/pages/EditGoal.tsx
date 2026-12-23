import { Link, useNavigate } from 'react-router';
import { BackIcon, ChevronIcon, PlusIcon } from '../components/icons';
import '../styles/newgoal.css';
import '../styles/editgoal.css';
import { useState, useEffect, type SubmitEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { capitalize } from '../lib/text';
import {
  addPillar,
  getActions,
  getGoalData,
  getPillarsData,
  removeAction,
  removePillar,
  updateLeadGoal,
  updatePillarTitle,
} from '../lib/database';

type LeadGoal = Awaited<ReturnType<typeof getGoalData>>[number];
type Pillars = Awaited<ReturnType<typeof getPillarsData>>;
type Actions = Awaited<ReturnType<typeof getActions>>;
// A pillar added on this page but not saved yet; its id is temporary.
type NewPillar = { id: string; title: string };

const MAX_PILLARS = 8;

export default function EditGoal() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [leadGoal, setLeadGoal] = useState<LeadGoal>();
  const [pillars, setPillars] = useState<Pillars>([]);
  const [actions, setActions] = useState<Actions>([]);
  const [openPillarId, setOpenPillarId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Deletes are staged here and only sent when the form is saved.
  const [removedPillarIds, setRemovedPillarIds] = useState<string[]>([]);
  const [removedActionIds, setRemovedActionIds] = useState<string[]>([]);
  // Additions are staged too, and inserted when the form is saved.
  const [newPillars, setNewPillars] = useState<NewPillar[]>([]);
  // Edited pillar names by pillar id. Kept in state because a pillar's input
  // only renders while its card is open, so FormData would miss closed ones.
  const [pillarTitles, setPillarTitles] = useState<Record<string, string>>({});
  // Unsaved goal fields; undefined means unchanged from leadGoal.
  const [draftTitle, setDraftTitle] = useState<string>();
  const [draftStatement, setDraftStatement] = useState<string>();
  const goalId = leadGoal?.id;
  const goalTitle = draftTitle ?? leadGoal?.title ?? '';
  const goalStatement = draftStatement ?? leadGoal?.center_statement ?? '';

  const visiblePillars = pillars.filter(
    (pillar) => !removedPillarIds.includes(pillar.id),
  );
  const visibleActions = actions.filter(
    (action) => !removedActionIds.includes(action.id),
  );
  // Saved pillars first, then the ones added on this page.
  const listedPillars = [
    ...visiblePillars.map((pillar) => ({
      id: pillar.id,
      title: pillarTitles[pillar.id] ?? pillar.title,
      isNew: false,
    })),
    ...newPillars.map((pillar) => ({ ...pillar, isNew: true })),
  ];
  const atMaxPillars = listedPillars.length >= MAX_PILLARS;

  useEffect(() => {
    if (!userId) return;
    getGoalData(userId)
      .then((goals) => setLeadGoal(goals.find((goal) => goal.is_active)))
      .catch((err) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    if (!goalId) return;
    getPillarsData(goalId)
      .then((data) => setPillars(data))
      .catch((err) => setError(err.message));
    getActions(goalId)
      .then((data) => setActions(data))
      .catch((err) => setError(err.message));
  }, [goalId]);

  function stagePillarRemoval(pillarId: string) {
    setRemovedPillarIds((ids) => [...ids, pillarId]);
    setOpenPillarId(null);
  }

  function renamePillar(pillarId: string, title: string) {
    setPillarTitles((titles) => ({ ...titles, [pillarId]: title }));
  }

  function stagePillarAddition() {
    if (atMaxPillars) return;
    const id = `new-${crypto.randomUUID()}`;
    setNewPillars((pillars) => [...pillars, { id, title: '' }]);
    setOpenPillarId(id);
  }

  function renameNewPillar(pillarId: string, title: string) {
    setNewPillars((pillars) =>
      pillars.map((pillar) =>
        pillar.id === pillarId ? { ...pillar, title } : pillar,
      ),
    );
  }

  function dropNewPillar(pillarId: string) {
    setNewPillars((pillars) =>
      pillars.filter((pillar) => pillar.id !== pillarId),
    );
    setOpenPillarId(null);
  }

  function stageActionRemoval(actionId: string) {
    setRemovedActionIds((ids) => [...ids, actionId]);
  }

  // Everything the user has changed but not saved yet, for the summary list.
  const pendingChanges: PendingChange[] = [];
  if (leadGoal && goalTitle.trim() !== leadGoal.title) {
    pendingChanges.push({
      key: 'goal-title',
      kind: 'Edited',
      label: 'Lead goal',
      detail: `${leadGoal.title} → ${goalTitle.trim() || '(empty)'}`,
      undo: () => setDraftTitle(undefined),
    });
  }
  if (leadGoal && goalStatement.trim() !== leadGoal.center_statement) {
    pendingChanges.push({
      key: 'goal-statement',
      kind: 'Edited',
      label: 'Center statement',
      undo: () => setDraftStatement(undefined),
    });
  }
  for (const pillar of visiblePillars) {
    const title = (pillarTitles[pillar.id] ?? pillar.title).trim();
    if (title === pillar.title) continue;
    pendingChanges.push({
      key: `rename-${pillar.id}`,
      kind: 'Renamed',
      label: 'Pillar',
      detail: `${pillar.title} → ${title || '(empty)'}`,
      undo: () => setPillarTitles(({ [pillar.id]: _, ...rest }) => rest),
    });
  }
  for (const pillar of newPillars) {
    pendingChanges.push({
      key: `add-${pillar.id}`,
      kind: 'Added',
      label: `Pillar: ${pillar.title.trim() || 'Untitled pillar'}`,
      undo: () => dropNewPillar(pillar.id),
    });
  }
  for (const pillar of pillars) {
    if (!removedPillarIds.includes(pillar.id)) continue;
    const actionCount = actions.filter(
      (action) => action.pillar_id === pillar.id,
    ).length;
    pendingChanges.push({
      key: `pillar-${pillar.id}`,
      kind: 'Removed',
      label: `Pillar: ${pillar.title}`,
      detail:
        actionCount > 0
          ? `and its ${actionCount} ${actionCount === 1 ? 'action' : 'actions'}`
          : undefined,
      undo: () =>
        setRemovedPillarIds((ids) => ids.filter((id) => id !== pillar.id)),
    });
  }
  for (const action of actions) {
    // Actions under a removed pillar are covered by the pillar's row.
    if (
      !removedActionIds.includes(action.id) ||
      removedPillarIds.includes(action.pillar_id)
    )
      continue;
    const pillarTitle = pillars.find((p) => p.id === action.pillar_id)?.title;
    pendingChanges.push({
      key: `action-${action.id}`,
      kind: 'Removed',
      label: `Action: ${action.title}`,
      detail: pillarTitle ? `from ${pillarTitle}` : undefined,
      undo: () =>
        setRemovedActionIds((ids) => ids.filter((id) => id !== action.id)),
    });
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting || !leadGoal) return;

    const title = goalTitle.trim();
    const statement = goalStatement.trim();

    if (!title) {
      setError('Give your goal a title.');
      return;
    }
    if (!statement) {
      setError('Write your center statement.');
      return;
    }

    const renamedPillars = visiblePillars
      .map((pillar) => ({
        id: pillar.id,
        oldTitle: pillar.title,
        title: (pillarTitles[pillar.id] ?? pillar.title).trim(),
      }))
      .filter((pillar) => pillar.title !== pillar.oldTitle);

    const addedTitles = newPillars.map((pillar) => pillar.title.trim());

    if (
      renamedPillars.some((pillar) => !pillar.title) ||
      addedTitles.some((pillarTitle) => !pillarTitle)
    ) {
      setError('Every pillar needs a name.');
      return;
    }

    const goalChanged =
      title !== leadGoal.title || statement !== leadGoal.center_statement;
    // remove_pillar already takes care of its own actions, so skip those here.
    const actionIdsToRemove = actions
      .filter(
        (action) =>
          removedActionIds.includes(action.id) &&
          !removedPillarIds.includes(action.pillar_id),
      )
      .map((action) => action.id);

    setError(null);
    setSubmitting(true);

    try {
      await Promise.all([
        goalChanged
          ? updateLeadGoal(leadGoal.id, title, statement)
          : Promise.resolve(),
        ...renamedPillars.map((pillar) =>
          updatePillarTitle(pillar.id, pillar.title),
        ),
        ...addedTitles.map((pillarTitle) =>
          addPillar(leadGoal.id, pillarTitle),
        ),
        ...removedPillarIds.map((id) => removePillar(id)),
        ...actionIdsToRemove.map((id) => removeAction(id)),
      ]);
      navigate('/');
    } catch (err) {
      console.error(err);
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="goal-page goal-page--edit">
      <header className="topbar">
        <Link className="topbar__close" to="/" aria-label="Back to Home">
          <BackIcon />
        </Link>
        <h1 className="topbar__title">Edit lead goal</h1>
      </header>

      <form
        className="goal-form"
        noValidate
        key={goalId ?? 'loading'}
        onSubmit={handleSubmit}
      >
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
                value={goalTitle}
                onChange={(event) => setDraftTitle(event.target.value)}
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
                value={goalStatement}
                onChange={(event) => setDraftStatement(event.target.value)}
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
              {listedPillars.map((pillar) => {
                const pillarActions = visibleActions.filter(
                  (action) => action.pillar_id === pillar.id,
                );
                const isOpen = openPillarId === pillar.id;
                const pillarTitle = pillar.title;
                return (
                  <article
                    key={pillar.id}
                    className={`pillar-card${isOpen ? ' is-open' : ''}`}
                  >
                    <button
                      className="pillar-card__toggle"
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenPillarId(isOpen ? null : pillar.id)}
                    >
                      <span className="pillar-card__name">
                        {pillarTitle.trim() || 'Untitled pillar'}
                      </span>
                      <span className="pillar-card__count">
                        {pillarActions.length}{' '}
                        {pillarActions.length === 1 ? 'action' : 'actions'}
                      </span>
                      <ChevronIcon className="pillar-card__chevron" />
                    </button>

                    {isOpen && (
                      <div className="pillar-card__body">
                        <div className="form-group">
                          <label
                            className="edit-sub"
                            htmlFor={`pillar-name-${pillar.id}`}
                          >
                            Pillar name
                          </label>
                          <input
                            className="form-input"
                            id={`pillar-name-${pillar.id}`}
                            type="text"
                            autoComplete="off"
                            placeholder="Name this pillar"
                            autoFocus={pillar.isNew}
                            value={pillarTitle}
                            onChange={(event) =>
                              pillar.isNew
                                ? renameNewPillar(pillar.id, event.target.value)
                                : renamePillar(pillar.id, event.target.value)
                            }
                          />
                        </div>

                        <span className="edit-sub">Actions</span>
                        {pillar.isNew && (
                          <span className="form-hint">
                            Save your changes to add actions to this pillar.
                          </span>
                        )}
                        <ul className="action-list">
                          {pillarActions.map((action) => (
                            <li key={action.id} className="action-item">
                              <span className="action-item__text">
                                <span className="action-item__name">
                                  {action.title}
                                </span>
                                <span className="action-item__meta">
                                  {capitalize(action.frequency)} ·{' '}
                                  {capitalize(action.difficulty)}
                                </span>
                              </span>
                              <button
                                className="link-danger"
                                type="button"
                                aria-label={`Delete ${action.title}`}
                                onClick={() => stageActionRemoval(action.id)}
                              >
                                Delete
                              </button>
                            </li>
                          ))}
                        </ul>

                        <button
                          className="link-danger"
                          type="button"
                          onClick={() =>
                            pillar.isNew
                              ? dropNewPillar(pillar.id)
                              : stagePillarRemoval(pillar.id)
                          }
                        >
                          Remove this pillar
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <button
              className="add-pillar"
              type="button"
              hidden={atMaxPillars}
              onClick={stagePillarAddition}
            >
              <PlusIcon size={18} />
              Add pillar
            </button>
            <p className="form-hint" hidden={!atMaxPillars}>
              A goal can have up to {MAX_PILLARS} pillars.
            </p>
          </section>

          {pendingChanges.length > 0 && (
            <section className="pending" aria-labelledby="pending-title">
              <h2 className="edit-pillars__title" id="pending-title">
                Unsaved changes ({pendingChanges.length})
              </h2>
              <ul className="pending__list">
                {pendingChanges.map((change) => (
                  <li
                    key={change.key}
                    className={`pending__item pending__item--${change.kind.toLowerCase()}`}
                  >
                    <span className="pending__text">
                      <span className="pending__kind">{change.kind}</span>
                      <span className="pending__label">{change.label}</span>
                      {change.detail && (
                        <span className="pending__detail">{change.detail}</span>
                      )}
                    </span>
                    <button
                      className="pending__undo"
                      type="button"
                      onClick={change.undo}
                    >
                      Undo
                    </button>
                  </li>
                ))}
              </ul>
              <p className="form-hint">
                Nothing is saved until you press Save changes.
              </p>
            </section>
          )}
        </div>

        <div className="action-bar">
          <p className="save-status" role="status">
            {error}
          </p>
          <button
            className="btn btn--primary btn--block btn--tall"
            type="submit"
            disabled={submitting || !leadGoal}
          >
            {submitting ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

type PendingChange = {
  key: string;
  kind: 'Added' | 'Edited' | 'Renamed' | 'Removed';
  label: string;
  detail?: string;
  undo: () => void;
};
