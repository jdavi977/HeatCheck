
/** Desktop header. On phones the links move to <BottomNav>. */
export default function Header({
  onAdd,
  onSignOut,
}: {
  onAdd: () => void;
  onSignOut: () => void;
}) {
  return (
    <header className="topnav">
      <div className="topnav__inner">
        <div className="topnav__actions">
          <button type="button" className="btn btn--primary topnav__add" onClick={onAdd}>
            Add action
          </button>
          <button type="button" className="icon-btn" aria-label="Reminders">
          </button>
          {/* Plain button for now. Add a class (e.g. a ghost/secondary variant) to style it. */}
          <button type="button" className="btn" onClick={onSignOut}>
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

export function BottomNav({ onAdd }: { onAdd: () => void }) {
  return (
    <nav aria-label="Primary" className="bottomnav">
      <button type="button" className="bottomnav__add" aria-label="Add action" onClick={onAdd}>
      </button>
    </nav>
  );
}
