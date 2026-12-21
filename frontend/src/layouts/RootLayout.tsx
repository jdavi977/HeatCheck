import { useState } from 'react';
import { Outlet } from 'react-router';
import { BottomNav } from '../components/BottomNav';
import { NewActionSheet } from '../components/NewActionSheet';
import '../styles/layout.css';

export default function RootLayout() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="app">
      <main className="app__main">
        <Outlet context={{ refreshKey }} />
      </main>
      <BottomNav onAdd={() => setSheetOpen(true)} />
      {sheetOpen && (
        <NewActionSheet
          onClose={() => setSheetOpen(false)}
          onAdded={() => setRefreshKey((key) => key + 1)}
        />
      )}
    </div>
  );
}
