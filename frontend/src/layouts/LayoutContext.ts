/**
 * layouts/LayoutContext.ts - what RootLayout shares with the pages it renders.
 *
 * Kept out of RootLayout.tsx so that Vite's fast refresh works (see auth/AuthContext.ts).
 */
import { useOutletContext } from 'react-router';

export interface LayoutContext {
  /** Goes up by one each time an action is added, so pages know to refetch. */
  refreshKey: number;
  /**
   * The user's profile time zone (profiles.timezone), or undefined while it loads.
   * Build every "today" from it with lib/dates.ts.
   */
  timeZone: string | undefined;
}

export const useLayoutContext = () => useOutletContext<LayoutContext>();
