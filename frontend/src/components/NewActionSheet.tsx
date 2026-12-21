import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { CloseIcon } from './icons';
import '../styles/sheet.css';
import {
  addAction,
  getActiveGoalId,
  getPillarsData,
  type Difficulty,
  type Frequency,
} from '../lib/database';
import { useAuth } from '../auth/AuthContext';
import { todayIn } from '../lib/dates';

type Pillars = Awaited<ReturnType<typeof getPillarsData>>;

export function NewActionSheet({
  timeZone,
  onClose,
  onAdded,
}: {
  /** The profile's time zone; undefined while it loads. */
  timeZone: string | undefined;
  onClose: () => void;
  onAdded: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Today in the profile's time zone, the same day get_today_actions uses.
  const today = timeZone ? todayIn(timeZone) : undefined;

  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pillars, setPillars] = useState<Pillars>();

  const { session } = useAuth();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let ignore = false;

    async function loadPillars(uid: string) {
      try {
        const goalId = await getActiveGoalId(uid);
        if (!goalId) return;
        const data = await getPillarsData(goalId);
        if (!ignore) setPillars(data);
      } catch {
        if (!ignore) setMessage('Could not load pillars');
      }
    }

    loadPillars(userId);
    return () => {
      ignore = true;
    };
  }, [userId]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting || !today) return;
    const formData = new FormData(event.currentTarget);
    const title = String(formData.get('title')).trim();
    if (!title) {
      setMessage('Please enter a name.');
      return;
    }

    setMessage('');
    setSubmitting(true);

    try {
      await addAction(
        title,
        String(formData.get('pillar')),
        String(formData.get('startDate')),
        formData.get('frequency') as Frequency,
        formData.get('difficulty') as Difficulty,
      );
      onAdded();
      ref.current?.close();
    } catch {
      setMessage('Could not add the action. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={onClose}
    >
      <div className="sheet__head">
        <h2 className="sheet__title" id="sheet-title">
          New action
        </h2>
        <button
          className="icon-btn"
          type="button"
          aria-label="Close"
          onClick={() => ref.current?.close()}
        >
          <CloseIcon />
        </button>
      </div>

      <form className="sheet__form" onSubmit={handleSubmit}>
        <label className="sheet__label">
          Name
          <input
            className="sheet__field"
            name="title"
            autoComplete="off"
            placeholder="e.g. Morning run"
            required
          />
        </label>
        <label className="sheet__label">
          Pillar
          <select className="sheet__field" name="pillar" required>
            {pillars?.map((pillar) => (
              <option key={pillar.id} value={pillar.id}>
                {pillar.title}
              </option>
            ))}
          </select>
        </label>
        <label className="sheet__label">
          How often
          <select className="sheet__field" name="frequency">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
        <label className="sheet__label">
          Difficulty
          <select
            className="sheet__field"
            name="difficulty"
            defaultValue="medium"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="sheet__label">
          Starts
          <input
            // Remount once today is known, so defaultValue takes effect.
            key={today}
            className="sheet__field"
            name="startDate"
            type="date"
            min={today}
            defaultValue={today}
            required
          />
        </label>
        <button
          className="btn btn--primary btn--block"
          type="submit"
          disabled={submitting || !today}
        >
          Add action
        </button>
        {message && (
          <p className="form__message" role="alert">
            {message}
          </p>
        )}
      </form>
    </dialog>
  );
}
