import { NavLink } from 'react-router';
import { FriendsIcon, GridIcon, HomeIcon, PlusIcon, TodayIcon } from './icons';

/** Bottom tab bar (styles in styles/layout.css). NavLink sets aria-current="page" on the active tab. */
export function BottomNav({ onAdd }: { onAdd: () => void }) {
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
        <button
          type="button"
          className="tabbar__add"
          aria-label="Add action"
          aria-haspopup="dialog"
          onClick={onAdd}
        >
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
