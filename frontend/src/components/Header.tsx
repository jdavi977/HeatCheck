import { NavLink } from 'react-router';
import { FriendsIcon, GridIcon, HomeIcon, PlusIcon, TodayIcon } from './icons';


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

/** Bottom tab bar (styles in styles/layout.css). NavLink sets aria-current="page" on the active tab. */
export function BottomNav() {
  return (
    <nav className="tabbar" aria-label="Primary">
      <div className="tabbar__inner">
        <NavLink className="tabbar__link" to="/" end>
          <HomeIcon />
          Home
        </NavLink>
        <NavLink className="tabbar__link" to="/tasks">
          <TodayIcon />
          Today
        </NavLink>
        {/* No add-task page yet: wire this up when it exists. */}
        <button type="button" className="tabbar__add" aria-label="Add task">
          <PlusIcon />
        </button>
        <NavLink className="tabbar__link" to="/heatmaps">
          <GridIcon />
          Heatmaps
        </NavLink>
        {/* No friends page yet: this goes to the 404 page for now. */}
        <NavLink className="tabbar__link" to="/friends">
          <FriendsIcon />
          Friends
        </NavLink>
      </div>
    </nav>
  );
}
