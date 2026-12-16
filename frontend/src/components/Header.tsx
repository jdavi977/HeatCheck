
/** Desktop header. On phones the links move to <BottomNav>. */
// onSignOut is passed by RootLayout
export default function Header({
  onSignOut,
}: {
  onSignOut: () => void;
}) {
  return (
    <header className="topnav">
      <div className="topnav__inner">
        <div className="topnav__actions">
          <button type="button" className="btn btn--primary topnav__add">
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

export function BottomNav() {
  return (
    <nav aria-label="Primary" className="bottomnav">
      <button type="button" className="bottomnav__add" aria-label="Add action">
      </button>
    </nav>
  );
}
