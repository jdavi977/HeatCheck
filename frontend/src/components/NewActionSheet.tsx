import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons';
import '../styles/sheet.css';

/** "New action" dialog, opened from the + button. Mount it to open it. */
export function NewActionSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local date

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

      {/* Not saved yet: method="dialog" only closes the sheet on submit. */}
      <form className="sheet__form" method="dialog">
        <label className="sheet__label">
          Name
          <input
            className="field"
            name="title"
            autoComplete="off"
            placeholder="e.g. Morning run"
            required
          />
        </label>
        <label className="sheet__label">
          Pillar
          {/* TODO: options from getPillarsData */}
          <select className="field" name="pillar" />
        </label>
        <label className="sheet__label">
          How often
          <select className="field" name="frequency">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </label>
        <label className="sheet__label">
          Difficulty
          <select className="field" name="difficulty" defaultValue="medium">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="sheet__label">
          Starts
          <input
            className="field"
            name="startDate"
            type="date"
            min={today}
            defaultValue={today}
            required
          />
        </label>
        <button className="btn btn--primary btn--block" type="submit">
          Add action
        </button>
      </form>
    </dialog>
  );
}
