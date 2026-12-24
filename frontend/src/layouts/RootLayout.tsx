import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { BottomNav } from '../components/BottomNav';
import { NewActionSheet } from '../components/NewActionSheet';
import { useAuth } from '../auth/AuthContext';
import { getTimezone } from '../lib/database';
import type { LayoutContext } from './LayoutContext';
import '../styles/layout.css';

export default function RootLayout() {
  const { session } = useAuth();
  const userId = session?.user.id;

  const [timeZone, setTimeZone] = useState<string>();
  const [refreshKey, setRefreshKey] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Load the profile's time zone once; every "today" in the app is built from it.
  // If it can't be read, fall back to the device's zone so the app still works.
  useEffect(() => {
    if (!userId) return;
    let ignore = false;

    getTimezone(userId)
      .then((zone) => {
        if (!ignore) setTimeZone(zone);
      })
      .catch(() => {
        if (!ignore)
          setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      });

    return () => {
      ignore = true;
    };
  }, [userId]);

  const context: LayoutContext = { refreshKey, timeZone };

  return (
    <div className="app">
      <main className="app__main">
        <Outlet context={context} />
      </main>
      <BottomNav onAdd={() => setSheetOpen(true)} />
      {sheetOpen && (
        <NewActionSheet
          timeZone={timeZone}
          onClose={() => setSheetOpen(false)}
          onAdded={() => setRefreshKey((key) => key + 1)}
        />
      )}
    </div>
  );
}
