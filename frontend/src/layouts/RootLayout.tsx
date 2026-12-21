import { useState } from 'react';
import { Outlet } from 'react-router';
import { BottomNav } from '../components/BottomNav';
import { NewActionSheet } from '../components/NewActionSheet';
import '../styles/layout.css';

export default function RootLayout() {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="app">
      <main className="app__main">
        <Outlet />
      </main>
      <BottomNav onAdd={() => setSheetOpen(true)} />
      {sheetOpen && <NewActionSheet onClose={() => setSheetOpen(false)} />}
    </div>
  );
}
